import { useEffect, useState } from 'react'
import { fetchPrimaryStation, primaryStation, type Station } from '../lib/stations'

/** The real station, with its fee, hours and zones from the database once they load. */
export function useStation(): Station {
  const [station, setStation] = useState<Station>(primaryStation)

  useEffect(() => {
    let active = true
    void fetchPrimaryStation().then((loaded) => {
      if (active) setStation(loaded)
    })
    return () => { active = false }
  }, [])

  return station
}
