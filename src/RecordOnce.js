import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * RecordOnce Component
 * Records audio with space key - hold to record, release to process and get AI reply
 */
function RecordOnce({ languageCode = 'en-US', className = '', conversationId = '', onStatusChange, onResponse }) {
  const [status, setStatus] = useState('idle'); // idle | recording | processing | done | error
  const [errorMessage, setErrorMessage] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [lastBlob, setLastBlob] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const maxRecordingTimerRef = useRef(null);
  const isKeyHeldRef = useRef(false);
  const audioRef = useRef(null);

  // Backend URL - smart environment detection
  const PROCESS_URL = 
    process.env.REACT_APP_API_URL ||
    (window.location.hostname.endsWith('github.io')
      ? 'https://maxine-sacral-gruffly.ngrok-free.dev/process'  // TODO: Replace with your production backend URL
      : 'http://localhost:8080/process');
  
  // Max recording time in ms (60 seconds)
  const MAX_RECORDING_TIME = 60000;


  // Notify parent of status changes
  useEffect(() => {
    if (onStatusChange) {
      onStatusChange(status);
    }
  }, [status, onStatusChange]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Stop recording if active
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) {
          console.error('Error stopping recorder on unmount:', e);
        }
      }
      
      // Release mic
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      
      // Clear timer
      if (maxRecordingTimerRef.current) {
        clearTimeout(maxRecordingTimerRef.current);
      }
      
      // Clear chunks
      chunksRef.current = [];
    };
  }, []);

  const startRecording = useCallback(async () => {
    // Prevent multiple simultaneous recordings or processing
    if (status === 'recording' || status === 'processing') {
      console.log('Already recording or processing - ignoring start');
      return;
    }

    // If audio is playing (status is 'done'), stop it first
    if (status === 'done' && audioRef.current && !audioRef.current.paused) {
      console.log('Stopping audio playback to start recording');
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    try {
      // Reset state
      setErrorMessage('');
      setLastBlob(null);
      chunksRef.current = [];

      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Try to use the preferred mimeType
      const mimeType = 'audio/webm;codecs=opus';
      let recorder;
      
      if (MediaRecorder.isTypeSupported(mimeType)) {
        recorder = new MediaRecorder(stream, { mimeType });
      } else {
        // Fallback to default (should still be opus/webm on modern Chrome)
        console.warn(`${mimeType} not supported, using default`);
        recorder = new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;

      // Handle data available
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      // Handle stop - triggers upload
      recorder.onstop = async () => {
        console.log('Recorder stopped, starting upload flow');
        await uploadAndTranscribe();
      };

      // Handle errors
      recorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        setStatus('error');
        setErrorMessage('Recording error occurred. Please try again.');
        cleanup();
      };

      // Start recording
      recorder.start();
      setStatus('recording');

      // Set max recording timer
      maxRecordingTimerRef.current = setTimeout(() => {
        console.log('Max recording time reached, auto-stopping');
        stopRecording();
      }, MAX_RECORDING_TIME);

    } catch (error) {
      console.error('Error starting recording:', error);
      
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setErrorMessage('Microphone access denied. Please enable microphone permissions in your browser settings.');
      } else if (error.name === 'NotFoundError') {
        setErrorMessage('No microphone found. Please connect a microphone and try again.');
      } else if (error.name === 'NotSupportedError') {
        setErrorMessage('MediaRecorder is not supported in this browser. Please use Chrome, Edge, or modern Safari.');
      } else {
        setErrorMessage(`Error accessing microphone: ${error.message}`);
      }
      
      setStatus('error');
      cleanup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const stopRecording = useCallback(() => {
    // Clear max recording timer
    if (maxRecordingTimerRef.current) {
      clearTimeout(maxRecordingTimerRef.current);
      maxRecordingTimerRef.current = null;
    }

    // Stop the recorder (will trigger onstop handler)
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch (error) {
        console.error('Error stopping recorder:', error);
        setStatus('error');
        setErrorMessage('Error stopping recording. Please try again.');
        cleanup();
      }
    }

    // Release mic immediately
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, []);

  const uploadAndTranscribe = async () => {
    setStatus('processing');

    try {
      // Check if we have chunks
      if (chunksRef.current.length === 0) {
        throw new Error('No audio data recorded');
      }

      // Create blob from chunks
      const blob = new Blob(chunksRef.current, { type: 'audio/webm;codecs=opus' });
      console.log('Created blob:', blob.size, 'bytes, type:', blob.type);
      
      // Store the blob
      setLastBlob(blob);

      // Warn if blob is too large (>15MB)
      if (blob.size > 15 * 1024 * 1024) {
        console.warn('Audio blob is very large:', blob.size, 'bytes');
      }

      // Convert blob to base64
      const base64 = await blobToBase64(blob);
      // Strip data URL prefix to get raw base64
      const base64Data = base64.split(',')[1];

      console.log('Uploading to:', PROCESS_URL);
      console.log('ConversationId:', conversationId);
      console.log('Current hostname:', window.location.hostname);
      
      // Send to backend
      const response = await fetch(PROCESS_URL, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          audioContentB64: base64Data,
          languageCode: languageCode,
          conversationId: conversationId,
        }),
      });

      if (!response.ok) {
        if (response.status === 0 || !response.status) {
          throw new Error('Backend unreachable');
        }
        throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      
      if (result.error) {
        throw new Error(result.error);
      }

      // Handle audio response
      let audioUrlValue = null;
      if (result.audioB64 && result.audioMime) {
        try {
          // Convert base64 to blob
          const audioBlob = base64ToBlob(result.audioB64, result.audioMime);
          // Create object URL
          audioUrlValue = URL.createObjectURL(audioBlob);
          
          // Play audio automatically (user gesture from keyup allows this)
          setTimeout(() => {
            if (audioRef.current) {
              audioRef.current.src = audioUrlValue;
              audioRef.current.play().catch(err => {
                console.warn('Autoplay prevented:', err);
              });
            }
          }, 100);
        } catch (audioError) {
          console.error('Error processing audio response:', audioError);
          if (result.replyText && !result.audioB64) {
            setErrorMessage("Audio unavailable");
          }
        }
      } else if (result.replyText) {
        // No audio but has text reply
        setErrorMessage("Audio unavailable");
      }

      // Call onResponse with all data (trust server state)
      if (onResponse) {
        onResponse({
          transcript: result.transcript || '',
          replyText: result.replyText || '',
          tasks: result.tasks || [],
          emailDrafts: result.emailDrafts || [],
          audioUrl: audioUrlValue,
          conversationId: result.conversationId || conversationId,
        });
      }

      setStatus('done');

    } catch (error) {
      console.error('Processing error:', error);
      
      // Network/CORS error
      if (error.message.includes('Backend unreachable') || error.message.includes('Failed to fetch')) {
        setErrorMessage(`Backend unreachable at ${PROCESS_URL}`);
      } else {
        setErrorMessage(`Processing failed: ${error.message}`);
      }
      
      setStatus('error');
    } finally {
      cleanup();
    }
  };

  const cleanup = () => {
    // Clear chunks
    chunksRef.current = [];
    
    // Clear timer
    if (maxRecordingTimerRef.current) {
      clearTimeout(maxRecordingTimerRef.current);
      maxRecordingTimerRef.current = null;
    }
    
    // Release mic if still active
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const blobToBase64 = (blob) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const base64ToBlob = (base64, mimeType) => {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  };

  // Handle keyboard events for space key
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if target is an input or textarea
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
      }

      // Prevent repeated keydown events when key is held
      if (e.code === 'Space' && !isKeyHeldRef.current) {
        e.preventDefault();
        isKeyHeldRef.current = true;
        startRecording();
      }
    };

    const handleKeyUp = (e) => {
      // Ignore if target is an input or textarea
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
      }

      if (e.code === 'Space' && isKeyHeldRef.current) {
        e.preventDefault();
        isKeyHeldRef.current = false;
        stopRecording();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [startRecording, stopRecording]);

  const getStatusText = () => {
    switch (status) {
      case 'idle':
        return 'Press and hold Space to talk';
      case 'recording':
        return '🎤 Recording… Release Space to send';
      case 'processing':
        return '🤖 Processing…';
      case 'done':
        return '';
      case 'error':
        return errorMessage;
      default:
        return '';
    }
  };

  const getStatusClass = () => {
    switch (status) {
      case 'recording':
        return 'recording-status';
      case 'processing':
        return 'uploading-status';
      case 'done':
        return 'done-status';
      case 'error':
        return 'error-status';
      default:
        return '';
    }
  };

  return (
    <div className={`record-once ${className}`}>
      {/* Hidden audio element for playback */}
      <audio ref={audioRef} style={{ display: 'none' }} />
      
      <div className="status-display">
        {status === 'error' && errorMessage ? (
          <div className="error-result">
            <p className="error-text">❌ {errorMessage}</p>
            <p className="error-hint">Press Space to try again</p>
          </div>
        ) : (
          <p className={`status-text ${getStatusClass()}`}>
            {getStatusText()}
          </p>
        )}
      </div>
    </div>
  );
}

export default RecordOnce;

