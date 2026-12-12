function Dashboard() {
  return (
    <div className="dashboard-page">

      {/* Welcome Section */}
      <div className="dashboard-header">
        <div>
          <h1>Engineering Dashboard</h1>
          <p>Welcome back! Here's an overview of your engineering workspace.</p>
        </div>

        <button className="add-project-btn">
          + New Project
        </button>
      </div>

      {/* Statistics */}
      <div className="stats-grid">

        <div className="stat-card">
          <span>Total Projects</span>
          <h2>0</h2>
          <p>Your engineering projects</p>
        </div>

        <div className="stat-card">
          <span>Saved Calculations</span>
          <h2>0</h2>
          <p>Your saved calculations</p>
        </div>

        <div className="stat-card">
          <span>Active Designs</span>
          <h2>0</h2>
          <p>Designs in progress</p>
        </div>

        <div className="stat-card">
          <span>Stored Files</span>
          <h2>0</h2>
          <p>Your uploaded documents</p>
        </div>

      </div>

      {/* Main Dashboard Content */}
      <div className="dashboard-grid">

        <div className="card recent-projects">
          <div className="section-heading">
            <h3>Recent Projects</h3>
            <span>View all</span>
          </div>

          <div className="empty-state">
            <h2>📁</h2>
            <h3>No projects yet</h3>
            <p>Your recent engineering projects will appear here.</p>
          </div>
        </div>

        <div className="card quick-actions">
          <h3>Quick Actions</h3>

          <button>+ Create New Project</button>
          <button>⚙ Open Calculators</button>
          <button>📐 Create New Design</button>
          <button>📂 Upload Engineering File</button>
        </div>

      </div>

      {/* Activity Section */}
      <div className="card activity-section">
        <h3>Recent Activity</h3>

        <div className="empty-state">
          <p>Your engineering activities will appear here.</p>
        </div>
      </div>

    </div>
  );
}

export default Dashboard;