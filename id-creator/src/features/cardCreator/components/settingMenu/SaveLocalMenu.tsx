import { appConfig } from "config/env.client";
import { useMemo, useState } from "react";
import "./SettingMenu.css"
import uuid from "react-uuid";
import { sortSavesByTimeDesc } from "features/cardCreator/utils/save/sortSaves";
import useSaveLocal, { LocalSave } from "features/cardCreator/hooks/useSaveLocal";
import EditIcon from "assets/icons/EditIcon";
import IconButton from "components/ui/iconButton/IconButton";
import ConfirmDialog from "components/ui/confirmDialog/ConfirmDialog";
import { useAppDispatch } from "stores/AppStore";
import { SaveLocation } from "features/cardCreator/constants";
import { requestRename, requestSave } from "features/cardCreator/utils/save/runCloudSave";
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import formatDisplayDate from "utils/formatDisplayDate";
import SaveNameDialog from "./SaveNameDialog";

enum PendingActionType {
    Delete = "Delete",
    Overwrite = "Overwrite",
}

enum NameDialogType {
    Create = "Create",
    Rename = "Rename",
}

type NameDialog = { type: NameDialogType.Create } | { type: NameDialogType.Rename, save: LocalSave }

interface PendingAction {
    type: PendingActionType
    save: LocalSave
}

const defaultSaveName = () => "Save "+new Date().toISOString()

const SaveLocalMenu=({close}:{close: ()=>void})=>{
    const editor = useCardEditor()
    const dispatch = useAppDispatch()

    const {saveData,isLoading,deleteSave,loadSave} = useSaveLocal(editor)
    const [nameDialog,setNameDialog] = useState<NameDialog|null>(null)
    const [pendingAction,setPendingAction] = useState<PendingAction|null>(null)
    const isFull = saveData.length>=appConfig.limits.card.localSaveMaxLen

    const submitName = (name:string)=>{
        if(nameDialog?.type===NameDialogType.Rename) dispatch(requestRename({editor,location:SaveLocation.Local,saveId:nameDialog.save.id,name}))
        else save(uuid(),name,true)
    }

    const save = (saveId:string,name:string,isNew:boolean)=>{
        dispatch(requestSave({editor,location:SaveLocation.Local,saveId,name,isNew}))
        close()
    }

    const remove = async (id:string)=>{
        if(await deleteSave(id)) dispatch(editor.forgetActiveSave({location:SaveLocation.Local,id}))
    }

    const confirmAction = ()=>{
        if(!pendingAction) return
        const {type,save:target} = pendingAction
        setPendingAction(null)
        if(type===PendingActionType.Delete) remove(target.id)
        else save(target.id,target.name,false)
    }

    const load = async (id:string)=>{
        const loaded = await loadSave(id)
        if(!loaded) return
        dispatch(editor.loadSave(loaded.saveInfo,SaveLocation.Local,{id:loaded.id,name:loaded.name}))
        close()
    }

    const sortedSaves = useMemo(
        ()=>sortSavesByTimeDesc(saveData),
        [saveData]
    )

    return<>
        <SaveNameDialog open={nameDialog!==null}
            title={nameDialog?.type===NameDialogType.Rename?"Rename the save":"Name the new save"}
            submitLabel={nameDialog?.type===NameDialogType.Rename?"Update":"Create"}
            initialName={nameDialog?.type===NameDialogType.Rename?nameDialog.save.name:defaultSaveName()}
            onSubmit={submitName}
            onClose={()=>setNameDialog(null)}/>
        <div className="save-menu-list local">
            {sortedSaves.map((data)=>
                <div className={`save-tab center-element-vertically`} key={data.id}>
                    {data.previewImg?<img className="save-preview-img" src={data.previewImg} alt="Card preview" />:<></>}
                    <p className="created-time">Last updated: {formatDisplayDate(data.updateTime, { withTime: true })}</p>
                    <p className="created-time">Created: {formatDisplayDate(data.saveTime, { withTime: true })}</p>
                    <div className="center-element save-tab-input-container">
                        <p>{data.name}</p>
                        <IconButton label={`Rename ${data.name}`} onClick={()=>setNameDialog({type:NameDialogType.Rename,save:data})}>
                            <EditIcon/>
                        </IconButton>
                    </div>
                    <div className="center-element">
                        <button className="main-button" onClick={()=>setPendingAction({type:PendingActionType.Delete,save:data})}>
                            Delete
                        </button>
                        <button className="main-button" onClick={()=>setPendingAction({type:PendingActionType.Overwrite,save:data})}>
                            Overwrite
                        </button>
                        <button className="main-button" onClick={()=>load(data.id)}>
                            Load
                        </button>
                    </div>
                </div>
            )}
        </div>
        <p>Current local save: {saveData.length}/{appConfig.limits.card.localSaveMaxLen}</p>
        <button className="main-button create-new-save-btn" disabled={isLoading||isFull} onClick={()=>setNameDialog({type:NameDialogType.Create})}>{isLoading?"Loading...":"Create a new save"}</button>
        {pendingAction && <ConfirmDialog
            message={pendingAction.type===PendingActionType.Delete
                ? `Delete the local save "${pendingAction.save.name}"? This can't be undone.`
                : `Overwrite the local save "${pendingAction.save.name}" with the current card?`}
            onConfirm={confirmAction}
            onCancel={()=>setPendingAction(null)}
        />}
    </>
}

export {SaveLocalMenu}
