'use client'
import React from "react";
import { ReactElement } from "react";
import "./ConfirmDialog.css"
import Dialog from "components/ui/dialog/Dialog";

interface ConfirmDialogProps {
    message: string
    details?: readonly string[]
    confirmLabel?: string
    cancelLabel?: string
    onConfirm: () => void
    onCancel: () => void
}

export default function ConfirmDialog({ message, details = [], confirmLabel = "Confirm", cancelLabel = "Cancel", onConfirm, onCancel }: ConfirmDialogProps): ReactElement {
    return <Dialog onClose={onCancel} label={message} role="alertdialog" className="confirm-dialog-container" backdropClassName="confirm-dialog-background" contentClassName="confirm-dialog-outline">
        <div className="confirm-dialog">
            <p className="confirm-dialog-message">{message}</p>
            {details.map((detail, i) => <p key={`${i}-${detail}`} className="confirm-dialog-detail">{detail}</p>)}
            <div className="confirm-dialog-buttons">
                <button type="button" className="main-button" onClick={onConfirm}>{confirmLabel}</button>
                <button type="button" className="main-button" onClick={onCancel}>{cancelLabel}</button>
            </div>
        </div>
    </Dialog>
}
