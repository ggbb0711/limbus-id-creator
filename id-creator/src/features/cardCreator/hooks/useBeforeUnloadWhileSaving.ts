import { useEffect } from "react"
import { isJobRunning } from "features/cardCreator/stores/SaveJobSlice"
import { useAppSelector } from "stores/AppStore"

export function useBeforeUnloadWhileSaving() {
    const isSaving = useAppSelector(state => state.saveJobs.jobs.some(isJobRunning))

    useEffect(() => {
        if (!isSaving) return
        const warn = (event: BeforeUnloadEvent) => event.preventDefault()
        window.addEventListener("beforeunload", warn)
        return () => window.removeEventListener("beforeunload", warn)
    }, [isSaving])
}
