
import type { StatusFilter } from '../types'


interface SongFiltersProps {
  searchQuery: string
  setSearchQuery: (value: string) => void
  statusFilter: StatusFilter
  setStatusFilter: (value: StatusFilter) => void
}


function SongFilters({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter
}: SongFiltersProps) {

  return (
    <div className="filter-row">

      <input
        aria-label="Search songs or artists"
        placeholder="Search songs or artists..."
        value={searchQuery}
        onChange={event =>
          setSearchQuery(event.target.value)
        }
      />

      <select
        aria-label="Filter by readiness"
        value={statusFilter}
        onChange={event => {

          const value = event.target.value

          if (
            value === "all" ||
            value === "ready" ||
            value === "practice"
          ) {
            setStatusFilter(value)
          }

        }}
      >

        <option value="all">
          All Songs
        </option>

        <option value="ready">
          Ready to Perform
        </option>

        <option value="practice">
          Needs Practice
        </option>

      </select>

    </div>
  )
}

export default SongFilters

