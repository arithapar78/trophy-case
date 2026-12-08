import { useEffect, useState } from 'react'
import { watchActivities, type HelperActivity } from '../lib/helperActivities'
import { watchCourses } from '../lib/helperCourses'
import { watchHelperProfile } from '../lib/helperProfile'
import { watchSavedColleges } from '../lib/helperSaved'
import type { Course, HelperProfile, SavedCollege } from '../lib/helperTypes'

// Everything the Helper screens read from the phone, kept up to date.
// `profile` is undefined until the first read, so screens can say "Loading".
export function useHelperData(): { profile: HelperProfile | undefined; courses: Course[]; activities: HelperActivity[]; saved: SavedCollege[] } {
  const [profile, setProfile] = useState<HelperProfile | undefined>(undefined)
  const [courses, setCourses] = useState<Course[]>([])
  const [activities, setActivities] = useState<HelperActivity[]>([])
  const [saved, setSaved] = useState<SavedCollege[]>([])
  useEffect(() => {
    const stops = [watchHelperProfile(setProfile), watchCourses(setCourses), watchActivities(setActivities), watchSavedColleges(setSaved)]
    return () => stops.forEach((stop) => stop())
  }, [])
  return { profile, courses, activities, saved }
}
