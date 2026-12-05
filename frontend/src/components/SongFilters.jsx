
function SongFilters({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter
}) {
  return (
    <div className="filter-row">
      <input
        aria-label="Search songs or artists"
        placeholder="Search songs or artists..."
        value={searchQuery}
        onChange={event => setSearchQuery(event.target.value)}
      />

      <select
        aria-label="Filter by readiness"
        value={statusFilter}
        onChange={event => setStatusFilter(event.target.value)}
      >
        <option value="all">All Songs</option>
        <option value="ready">Ready to Perform</option>
        <option value="practice">Needs Practice</option>
      </select>
    </div>
  )
}

export default SongFilters
