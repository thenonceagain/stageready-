
interface DashboardProps {
  totalSongs: number
  readySongs: number
  needsPractice: number
}


function Dashboard({
  totalSongs,
  readySongs,
  needsPractice
}: DashboardProps) {

  return (
    <div className="stats-grid">

      <div className="stat-card">
        <p>Total Songs</p>
        <h3>{totalSongs}</h3>
      </div>

      <div className="stat-card ready">
        <p>Performance Ready</p>
        <h3>{readySongs}</h3>
      </div>

      <div className="stat-card practice">
        <p>Needs Practice</p>
        <h3>{needsPractice}</h3>
      </div>

    </div>
  )
}

export default Dashboard
