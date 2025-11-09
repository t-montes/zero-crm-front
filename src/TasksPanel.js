import './TasksPanel.css';

function TasksPanel({ tasks }) {
  if (!tasks || tasks.length === 0) {
    return null;
  }

  const formatTime = (startTime) => {
    if (!startTime) return null;
    try {
      const date = new Date(startTime);
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch {
      return null;
    }
  };

  // Limit to 3 tasks
  const displayTasks = tasks.slice(0, 3);

  return (
    <div className="tasks-panel">
      <h2 className="panel-header">Tasks</h2>
      <div className="tasks-list">
        {displayTasks.map((task) => (
          <div key={task.id} className="task-item">
            <div className="task-title">{task.title || 'Untitled Task'}</div>
            <div className="task-meta">
              <span>⏱ {task.duration_minutes || 0}m</span>
              <span>⚙ {task.complexity || 0}/5</span>
              {task.start_time && (
                <span>🕑 {formatTime(task.start_time)}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TasksPanel;

