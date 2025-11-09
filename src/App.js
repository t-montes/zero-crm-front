import './App.css';
import RecordOnce from './RecordOnce';
import './RecordOnce.css';
import TasksPanel from './TasksPanel';
import './TasksPanel.css';
import DraftsPanel from './DraftsPanel';
import './DraftsPanel.css';

import { useState, useCallback, useEffect } from 'react';

function App() {
  const [notificationCount] = useState(3);
  const [selectedLanguage, setSelectedLanguage] = useState('en-US');
  const [bubbleStatus, setBubbleStatus] = useState('idle');
  
  // Global state
  const [conversationId, setConversationId] = useState('');
  const [tasks, setTasks] = useState([]);
  const [emailDrafts, setEmailDrafts] = useState([]);
  const [transcript, setTranscript] = useState('');
  const [replyText, setReplyText] = useState('');
  const [audioUrl, setAudioUrl] = useState('');

  // Initialize conversationId on mount
  useEffect(() => {
    const storageKey = 'voice-crm-conversation-id';
    let id = localStorage.getItem(storageKey);
    
    if (!id) {
      // Generate UUID v4
      id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : ((r & 0x3) | 0x8);
        return v.toString(16);
      });
      localStorage.setItem(storageKey, id);
    }
    
    setConversationId(id);
  }, []);

  const handleStatusChange = useCallback((status) => {
    setBubbleStatus(status);
  }, []);

  const handleResponse = useCallback((data) => {
    // Update transcript and replyText
    if (data.transcript !== undefined) {
      setTranscript(data.transcript);
    }
    if (data.replyText !== undefined) {
      setReplyText(data.replyText);
    }
    
    // Replace tasks and emailDrafts (trust server state)
    if (data.tasks !== undefined) {
      setTasks(data.tasks);
    }
    if (data.emailDrafts !== undefined) {
      setEmailDrafts(data.emailDrafts);
    }
    
    // Update audioUrl (revoke previous first)
    if (data.audioUrl) {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      setAudioUrl(data.audioUrl);
    }
    
    // Update conversationId if echoed back
    if (data.conversationId) {
      setConversationId(data.conversationId);
    }
  }, [audioUrl]);

  return (
    <div className="App">
      {/* Header with nav elements */}
      <header className="top-nav">
        <div className="nav-left">
          <img 
            src={`${process.env.PUBLIC_URL}/icon.png`} 
            alt="Zero-Click Voice CRM" 
            className="app-icon"
          />
          <button className="menu-btn" aria-label="Menu">
            <div className="hamburger"></div>
            <div className="hamburger"></div>
            <div className="hamburger"></div>
          </button>
        </div>
        <div className="nav-right">
          {/* Language Selector in navbar */}
          <div className="language-selector">
            <label htmlFor="language">Language</label>
            <select 
              id="language"
              value={selectedLanguage} 
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="language-dropdown"
            >
              <option value="en-US">English (US)</option>
              <option value="es-419">Spanish (LatAm)</option>
              <option value="es-ES">Spanish (Spain)</option>
              <option value="fr-FR">French</option>
              <option value="de-DE">German</option>
              <option value="it-IT">Italian</option>
              <option value="pt-BR">Portuguese</option>
              <option value="ja-JP">Japanese</option>
              <option value="zh-CN">Chinese</option>
              <option value="ko-KR">Korean</option>
            </select>
          </div>
          
          <button className="notification-btn" aria-label="Notifications">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            {notificationCount > 0 && (
              <span className="notification-badge">{notificationCount}</span>
            )}
          </button>
          
          <button className="profile-btn" aria-label="Profile">
            <div className="profile-pic">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
            </div>
          </button>
        </div>
      </header>

      {/* Side Panels */}
      <DraftsPanel emailDrafts={emailDrafts} />
      <TasksPanel tasks={tasks} />

      {/* Main content area */}
      <main className={`main-content ${emailDrafts.length > 0 ? 'has-drafts' : ''} ${tasks.length > 0 ? 'has-tasks' : ''}`}>
        {/* Animated voice bubble */}
        <div className={`voice-bubble ${bubbleStatus === 'recording' ? 'recording' : ''} ${bubbleStatus === 'processing' ? 'uploading' : ''}`}>
          <div className="bubble-core"></div>
          <div className="bubble-layer layer-1"></div>
          <div className="bubble-layer layer-2"></div>
          <div className="bubble-layer layer-3"></div>
          <div className="thinking-halo"></div>
        </div>

        {/* RecordOnce Component */}
        <RecordOnce 
          languageCode={selectedLanguage} 
          conversationId={conversationId}
          onStatusChange={handleStatusChange}
          onResponse={handleResponse}
        />
        
        {/* Transcript and Reply Display */}
        {(transcript || replyText) && (
          <div className="conversation-result">
            {transcript && (
              <div className="transcript-section">
                <p className="transcript-text">{transcript}</p>
              </div>
            )}
            {replyText && (
              <div className="reply-section">
                <p className="reply-caption">{replyText}</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

