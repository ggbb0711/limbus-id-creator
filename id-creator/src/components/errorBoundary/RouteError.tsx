'use client'
import React, { useEffect } from "react";
import { reportError } from "utils/reportError";
import ErrorFallback from "./ErrorFallback";

export interface RouteErrorProps {
    error: Error & { digest?: string }
    retry: () => void
}

export default function RouteError({ error, retry }: RouteErrorProps) {
    useEffect(() => {
        reportError(error, { context: "route" })
    }, [error])

    return <ErrorFallback onRetry={retry} />
}
