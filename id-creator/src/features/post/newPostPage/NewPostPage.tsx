'use client'
import { canAddTag } from "utils/canAddTag";
import { appConfig } from "config/env.client";
import React, { useEffect, useRef, useState } from "react";
import { ReactElement } from "react";
import "./NewPostPage.css";
import TagInput from "features/post/components/tagInput/TagInput";
import TagsContainer from "features/post/components/tagsContainer/TagsContainer";
import { ITag } from "features/post/utils/TagList";
import { EMPTY_PICK, InitialSave, POST_SAVE_TYPES, PostSaveType, SAVE_MODE_BY_TYPE, SlidePick, buildUploadTags, newPickedSave, pickFromPost, pickSave, refreshSave, savePagesOf, toCreateRequest, toUpdateRequest, undoRefresh, userTagsFromPost, validateNewPost } from "features/post/utils/newPost";
import { SearchSaveInput, useLazyGetSaveQuery } from "features/cardCreator";
import RichTextEditor from "features/post/components/richTextEditor/RichTextEditor";
import { useRouter } from "next/navigation";
import { useAddAlert } from "hooks/useAddAlert";
import { useAuth } from "hooks/useAuth";
import { useCreatePostMutation, useUpdatePostMutation } from "features/post/api/PostApi";
import { revalidatePost } from "features/post/api/server/revalidatePost";
import getApiErrorMessage from "api/getApiErrorMessage";
import LoginPromptButton from "components/loginMenu/LoginPromptButton";
import BusyButton from "components/ui/busyButton/BusyButton";
import Spinner from "components/ui/spinner/Spinner";
import { IPost } from "features/post/types/IPost";
import SlidePicker from "./SlidePicker";
import { postPath } from "utils/postUrl";

const SAVE_SEARCH_ID = "search-save"

export default function NewPostPage({ post, initialSave }: { post?: IPost, initialSave?: InitialSave | null }): ReactElement {
    const limits = appConfig.limits.post
    const { maxTitleLength, maxUserTags, maxImages } = limits
    const isEditing = post !== undefined
    const [postName, setPostName] = useState(post?.title ?? "")
    const [tags, setTags] = useState<ITag[]>(() => (post ? userTagsFromPost(post.tags) : []))
    const [pick, setPick] = useState<SlidePick>(() => (post ? pickFromPost(post) : EMPTY_PICK))
    const [loadingSave, setLoadingSave] = useState(false)
    const [getSave] = useLazyGetSaveQuery()
    const initialLoaded = useRef(false)
    const [saveType, setSaveType] = useState<PostSaveType>("Identity")
    const [description, setDescription] = useState(post?.description ?? "")
    const { user: loginUser, isInitializing } = useAuth()
    const addAlert = useAddAlert()
    const router = useRouter()

    const [createPost, { isLoading: isPosting }] = useCreatePostMutation()
    const [updatePost, { isLoading: isUpdating }] = useUpdatePostMutation()
    const isBusy = isPosting || isUpdating

    async function submit(uploadTags: string[]) {
        if (post) {
            const updated = await updatePost({ id: post.id, body: { description, tags: uploadTags, ...toUpdateRequest(pick) } }).unwrap()
            await revalidatePost(updated, post.userId)
            return updated
        }
        return await createPost({ title: postName.trim(), description, ...toCreateRequest(pick), tags: uploadTags }).unwrap()
    }

    async function handleSubmit() {
        if (isBusy) return
        const saves = pick.saves
        const invalid = validateNewPost({ title: postName, saves }, limits)
        if (invalid) return addAlert("Failure", invalid)
        const uploadTags = buildUploadTags(tags, saves, maxUserTags)
        if ("error" in uploadTags) return addAlert("Failure", uploadTags.error)
        try {
            router.push(postPath(await submit(uploadTags.tags)))
        } catch (error) {
            addAlert("Failure", getApiErrorMessage(error))
        }
    }

    async function loadSave(saveId: string, type: PostSaveType, apply: (current: SlidePick, latest: { name: string, pages: ReturnType<typeof savePagesOf> }) => { pick: SlidePick } | { error: string }) {
        setLoadingSave(true)
        try {
            const save = await getSave({ saveId, saveMode: SAVE_MODE_BY_TYPE[type] }).unwrap()
            const latest = { name: save.name, pages: savePagesOf(save.saveInfo) }
            const result = apply(pick, latest)
            if ("error" in result) return addAlert("Failure", result.error)
            setPick(current => {
                const next = apply(current, latest)
                return "error" in next ? current : next.pick
            })
        } catch (error) {
            addAlert("Failure", getApiErrorMessage(error))
        } finally {
            setLoadingSave(false)
        }
    }

    const addPickedSave = (saveId: string, type: PostSaveType, pageId?: string) =>
        loadSave(saveId, type, (current, latest) => pickSave(current, newPickedSave(saveId, type, latest.name, latest.pages), limits, pageId))

    function refreshPickedSave(key: string) {
        const save = pick.saves.find(candidate => candidate.key === key)
        if (!save?.saveId) return
        void loadSave(save.saveId, save.type, (current, latest) => refreshSave(current, key, latest, limits.maxSlides))
    }

    useEffect(() => {
        if (!initialSave || !loginUser || isEditing || initialLoaded.current) return
        initialLoaded.current = true
        void addPickedSave(initialSave.saveId, initialSave.type, initialSave.pageId)
    })

    function chooseSave({ id }: { id: string }) {
        void addPickedSave(id, saveType)
    }

    if (isInitializing) return <div className="page-container post-page">
        <div className="page-content center-element-vertically"><Spinner/></div>
    </div>

    return <div className="page-container post-page">
        {loginUser ? <div className="page-content">
            <h1 className="header-txt">{isEditing ? "Edit post" : "Create new post"}</h1>
            <div className="post-input-container">
                {isEditing ? <>
                    <label htmlFor="post-name">Post Name:</label>
                    <input type="text" name="post-name" id="post-name" className="input" value={postName} readOnly aria-describedby="post-name-hint"/>
                    <p id="post-name-hint" className="post-input-hint">The post name can&apos;t be changed after posting.</p>
                </> : <>
                    <label htmlFor="post-name">Post Name (Required) {postName.length}/{maxTitleLength}: </label>
                    <input type="text" name="post-name" id="post-name" className="input" placeholder="Enter the post name" maxLength={maxTitleLength} value={postName} onChange={(e) => setPostName(e.target.value)}/>
                </>}
            </div>
            <div className="post-input-container">
                <label htmlFor="tag">Tags {tags.length}/{maxUserTags}:</label>
                <TagInput completeFn={(tag) => { if (canAddTag(tags, tag, maxUserTags)) setTags([...tags, tag]) }} maxTag={maxUserTags} selectedCount={tags.length} customClass={"input"} id={"tag"} ></TagInput>
            </div>
            {tags.length > 0 && <TagsContainer tags={tags} deleteTag={(i) => setTags(tags.filter((_, index) => index !== i))}/>}

            <div className="post-input-container">
                <div>
                    <label htmlFor={SAVE_SEARCH_ID}>
                        {`Enter ID/EGO you want to add to the post (Required) ${pick.saves.length}/${maxImages}:`}
                    </label>
                    <div className="post-save-mode-container" role="radiogroup" aria-label="Save type">
                        {POST_SAVE_TYPES.map(type =>
                            <div className="center-element" key={type}>
                                <label htmlFor={type}>{type}</label>
                                <input type="radio" id={type} name="saveMode" value={type} checked={saveType === type} onChange={() => setSaveType(type)} />
                            </div>
                        )}
                    </div>
                </div>
                <div className="post-save-mode-input-container">
                    <SearchSaveInput userId={loginUser.id} saveMode={SAVE_MODE_BY_TYPE[saveType]} chooseSave={chooseSave} inputId={SAVE_SEARCH_ID}/>
                </div>
                {loadingSave && <p className="post-input-hint" role="status">Loading the save...</p>}
                <SlidePicker pick={pick} limits={limits} onChange={setPick}
                    onRefresh={isEditing ? refreshPickedSave : undefined}
                    onUndoRefresh={isEditing ? key => setPick(current => undoRefresh(current, key, limits.maxSlides)) : undefined}/>
            </div>
            <div className="post-input-container">
                <p>Description:</p>
                <RichTextEditor className="post-description-input" id="description" label="Description" value={description} onChange={setDescription} toolbar/>
            </div>
            {isEditing
                ? <BusyButton busy={isUpdating} busyText="Saving..." onClick={handleSubmit}>Save changes</BusyButton>
                : <BusyButton busy={isPosting} busyText="Posting..." onClick={handleSubmit}>Post</BusyButton>}
        </div> :
            <div className="page-content">
                Please login to post
                <LoginPromptButton/>
            </div>}
    </div>
}
