import { useRef, useState } from "react";
import { ReactElement } from "react";
import uuid from "react-uuid";
import { shallowEqual } from "react-redux";
import { ILinkedPost, ISaveFile } from "features/cardCreator/types/ISaveFile";
import ConfirmDialog from "components/ui/confirmDialog/ConfirmDialog";
import getApiErrorMessage from "api/getApiErrorMessage";
import { useApiErrorAlert } from "hooks/useApiErrorAlert";
import "./SaveCloudMenu.css";
import "./SettingMenu.css";
import { CardInfo } from "features/cardCreator/types/CardInfo";
import { useAddAlert } from "hooks/useAddAlert";
import { useAuth } from "hooks/useAuth";
import { useAppSelector, useAppDispatch } from "stores/AppStore";
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import { closeSettingMenu } from "features/cardCreator/stores/SettingMenuSlice";
import { SaveJobStatus, isSaveJob } from "features/cardCreator/stores/SaveJobSlice";
import { SaveLocation } from "features/cardCreator/constants";
import { requestRename, requestSave } from "features/cardCreator/utils/save/runCloudSave";
import Spinner from "components/ui/spinner/Spinner";
import LoginPromptButton from "components/loginMenu/LoginPromptButton";
import {
    useGetSaveListQuery,
    useLazyGetSaveQuery,
    useDeleteSaveMutation,
} from "features/cardCreator/api/SaveInfoApi";
import formatDisplayDate from "utils/formatDisplayDate";
import BusyButton from "components/ui/busyButton/BusyButton";
import IconButton from "components/ui/iconButton/IconButton";
import EditIcon from "assets/icons/EditIcon";
import { useDebouncedValue } from "hooks/useDebouncedValue";
import { appConfig } from "config/env.client";
import SaveNameDialog from "./SaveNameDialog";
import LinkedPosts from "./LinkedPosts";
import { pageCountOf } from "components/ui/pagination/Pagination";
import ArrowDownIcon from "assets/icons/ArrowDownIcon";

function SaveCloudTab({saveName,saveDate,previewUrl,linkedPosts,busy,deleteSave,loadSave,overwriteSave,renameSave}:{saveName:string,saveDate:string,previewUrl:string,linkedPosts:ILinkedPost[],busy:boolean,deleteSave:()=>void,loadSave:()=>void,overwriteSave:()=>void,renameSave:()=>void}):ReactElement{
    return <div className="save-cloud-tab">
        <div className="center-element save-cloud-tab-content">
            <img className="preview-img" src={previewUrl} alt="Card preview" />
            <div style={{textAlign:"left"}}>
                <p className="created-time">Updated: {formatDisplayDate(saveDate, { withTime: true })}</p>
                <div className="center-element save-tab-input-container">
                    <p>{saveName}</p>
                    <IconButton label={`Rename ${saveName}`} onClick={renameSave}><EditIcon/></IconButton>
                </div>
            </div>
        </div>
        <LinkedPosts posts={linkedPosts} saveName={saveName}/>
        <div className="center-element save-cloud-tab-button-container">
            <button className="main-button" onClick={deleteSave}>
                Delete
            </button>
            <BusyButton busy={busy} busyText="Saving..." onClick={overwriteSave}>
                Overwrite
            </BusyButton>
            <button className="main-button" onClick={loadSave}>
                Load
            </button>
        </div>
    </div>
}

function CloudSavePager({page,pageCount,total,onChange}:{page:number,pageCount:number,total:number,onChange:(page:number)=>void}):ReactElement{
    return <nav aria-label="Cloud save pages" className="save-cloud-pager">
        <div className="save-cloud-pager-row">
            <IconButton label="Previous page" className="save-cloud-pager-prev" disabled={page<=0} onClick={()=>onChange(page-1)}><ArrowDownIcon/></IconButton>
            <p>Page {page+1} / {Math.max(1,pageCount)}</p>
            <IconButton label="Next page" className="save-cloud-pager-next" disabled={page>=pageCount-1} onClick={()=>onChange(page+1)}><ArrowDownIcon/></IconButton>
        </div>
        <p className="save-cloud-pager-total">{total} {total===1?"save":"saves"}</p>
    </nav>
}

function deleteMessage(save: Pick<ISaveFile<CardInfo>, "name" | "linkedPosts">): string {
    const base = `Delete the cloud save "${save.name}"? This can't be undone.`
    const linkedCount = save.linkedPosts?.length ?? 0
    if (linkedCount === 0) return base
    return `${base} This save is used in ${linkedCount} post${linkedCount === 1 ? "" : "s"}. The posts keep their copy of the card, but you won't be able to update them from this save.`
}

enum PendingActionType {
    Delete = "Delete",
    Overwrite = "Overwrite",
}

interface PendingAction {
    type: PendingActionType
    save: Pick<ISaveFile<CardInfo>, "id" | "name" | "linkedPosts">
}

enum NameDialogType {
    Create = "Create",
    Rename = "Rename",
}

type NameDialog = { type: NameDialogType.Create } | { type: NameDialogType.Rename, save: Pick<ISaveFile<CardInfo>, "id" | "name"> }

export default function SaveCloudMenu():ReactElement{
    const [nameDialog,setNameDialog] = useState<NameDialog|null>(null)
    const [searchSaveName,setSearchSaveName] = useState("")
    const debouncedSearchName = useDebouncedValue(searchSaveName, appConfig.timing.searchDebounceMs)
    const {user: loginUser} = useAuth()
    const addAlert = useAddAlert()
    const dispatch = useAppDispatch()

    const editor = useCardEditor()
    const { saveMode } = editor
    const busySaveIds = useAppSelector(state => state.saveJobs.jobs
        .filter(job => job.mode === saveMode && isSaveJob(job) && job.status !== SaveJobStatus.Failed)
        .map(job => job.saveId), shallowEqual)

    const pageSize = appConfig.paging.cloudSavesPerPage
    const [requestedPage, setRequestedPage] = useState({ searchName: "", page: 0 })
    const listRef = useRef<HTMLDivElement>(null)
    const [knownTotal, setKnownTotal] = useState(0)
    const pageCount = pageCountOf(knownTotal, pageSize)
    const wantedPage = requestedPage.searchName === debouncedSearchName ? requestedPage.page : 0
    const page = Math.min(wantedPage, Math.max(0, pageCount - 1))

    const { data: saveListData, isFetching: isLoadingSaveList, error: saveListError } = useGetSaveListQuery(
        { userId: loginUser?.id ?? "", searchName: debouncedSearchName, saveMode, page, limit: pageSize },
        { skip: !loginUser }
    )
    const saveList = saveListData?.list ?? []
    if (saveListData && saveListData.total !== knownTotal) setKnownTotal(saveListData.total)

    function changePage(next: number) {
        setRequestedPage({ searchName: debouncedSearchName, page: next })
        listRef.current?.scrollTo?.({ top: 0 })
    }
    useApiErrorAlert(saveListError, "Couldn't load your cloud saves")
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)

    const [triggerGetSave, { isFetching: isLoadingSave }] = useLazyGetSaveQuery()
    const [deleteSaveMutation, { isLoading: isDeleting }] = useDeleteSaveMutation()

    const isLoadingSaveData = isLoadingSaveList || isLoadingSave || isDeleting

    function queueSave(saveId: string, name: string, isNew: boolean) {
        dispatch(requestSave({ editor, location: SaveLocation.Cloud, saveId, name, isNew }))
        dispatch(closeSettingMenu())
    }

    function submitName(name: string) {
        if (nameDialog?.type === NameDialogType.Rename) dispatch(requestRename({ editor, location: SaveLocation.Cloud, saveId: nameDialog.save.id, name }))
        else queueSave(uuid(), name, true)
    }

    async function deleteSave(saveId: string) {
        try {
            await deleteSaveMutation({ saveMode, saveId }).unwrap()
            dispatch(editor.forgetActiveSave({ location: SaveLocation.Cloud, id: saveId }))
            addAlert("Success", "Deleted")
        } catch (error) {
            addAlert("Failure", getApiErrorMessage(error, "Couldn't delete the save"))
        }
    }

    async function loadSave(saveId: string) {
        try {
            const result = await triggerGetSave({ saveId, saveMode }).unwrap()
            dispatch(editor.loadSave(result.saveInfo, SaveLocation.Cloud, { id: result.id, name: result.name, saveTime: result.saveTime, userId: loginUser?.id }))
            dispatch(closeSettingMenu())
        } catch (error) {
            addAlert("Failure", getApiErrorMessage(error, "Couldn't load the save"))
        }
    }

    function confirmAction() {
        if (!pendingAction) return
        const { type, save } = pendingAction
        setPendingAction(null)
        if (type === PendingActionType.Delete) deleteSave(save.id)
        else queueSave(save.id, save.name, false)
    }

    const loadCreateNewSaveButton = ()=>{
        if(!loginUser) return <LoginPromptButton className="main-button create-new-save-btn"/>
        return <button className="main-button create-new-save-btn" onClick={()=>setNameDialog({ type: NameDialogType.Create })}>Create a new save</button>
    }

    return <div className="save-cloud-container">
        <SaveNameDialog open={nameDialog!==null}
            title={nameDialog?.type===NameDialogType.Rename?"Rename the save":"Name the new save"}
            submitLabel={nameDialog?.type===NameDialogType.Rename?"Update":"Create"}
            initialName={nameDialog?.type===NameDialogType.Rename?nameDialog.save.name:"New save file"}
            onSubmit={submitName} onClose={()=>setNameDialog(null)}/>
        <div >
            <label htmlFor="searchCloudSaveName">Search: </label>
            <input className="input save-cloud-name-input" name="searchCloudSaveName" id="searchCloudSaveName" type="text" placeholder="Save name" value={searchSaveName} onChange={(e)=>setSearchSaveName(e.target.value)}/>
        </div>
        <div className="save-menu-list-container" ref={listRef}>
            {isLoadingSaveData?<div className="loading-cloud-tab"><Spinner/></div>:<></>}
            <div className="save-menu-list">
                {loginUser?<>
                    {saveList.map(save=><SaveCloudTab key={save.id} saveDate={save.saveTime} saveName={save.name} previewUrl={save.previewImg ?? ""} linkedPosts={save.linkedPosts ?? []} busy={busySaveIds.includes(save.id)}
                                    deleteSave={()=>setPendingAction({ type: PendingActionType.Delete, save })} loadSave={()=>loadSave(save.id)} overwriteSave={()=>setPendingAction({ type: PendingActionType.Overwrite, save })}
                                    renameSave={()=>setNameDialog({ type: NameDialogType.Rename, save })}/>)}
                </>:
                    <div className="save-cloud-login-remainder">
                        <p>Please login to save to the cloud</p>
                        <LoginPromptButton/>
                    </div>
                }
            </div>
        </div>
        {loginUser && <CloudSavePager page={page} pageCount={pageCount} total={knownTotal} onChange={changePage}/>}
        {loadCreateNewSaveButton()}
        {pendingAction && <ConfirmDialog
            message={pendingAction.type === PendingActionType.Delete
                ? deleteMessage(pendingAction.save)
                : `Overwrite the cloud save "${pendingAction.save.name}" with the current card?`}
            onConfirm={confirmAction}
            onCancel={() => setPendingAction(null)}
        />}
    </div>
}
