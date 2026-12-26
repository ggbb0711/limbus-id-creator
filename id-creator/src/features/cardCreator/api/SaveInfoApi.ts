import { appConfig } from "config/env.client";
import { BaseApi } from "api/BaseApi";
import { SaveMode } from "features/cardCreator/constants";
import { ISaveFile, ISaveList } from "features/cardCreator/types/ISaveFile";
import { IIdInfo } from "features/cardCreator/types/IIdInfo";
import { CardInfo } from "features/cardCreator/types/CardInfo";
import { IEgoInfo } from "features/cardCreator/types/IEgoInfo";
import { unwrapData } from "api/unwrapData";

const SAVE_TYPES = { ID: 'Identity', EGO: 'Ego' } as const satisfies Record<SaveMode, string>

function getSaveEndpoint(saveMode: SaveMode): string {
    return `Save/${SAVE_TYPES[saveMode]}`
}
function getSaveTag(saveMode: SaveMode) {
    return { type: 'Save' as const, id: SAVE_TYPES[saveMode] }
}

export const SaveInfoApi = BaseApi.injectEndpoints({
    endpoints: (builder) => ({
        getSaveList: builder.query<ISaveList<IIdInfo | IEgoInfo>, { userId: string, searchName: string, saveMode: SaveMode, page?: number, limit?: number }>({
            query: ({ userId, searchName, saveMode, page = 0, limit = appConfig.paging.cloudSavesPerPage }) =>
                `/${getSaveEndpoint(saveMode)}?${new URLSearchParams({ userId, searchName, page: String(page), limit: String(limit) })}`,
            transformResponse: unwrapData<ISaveList<IIdInfo | IEgoInfo>>,
            providesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        getSave: builder.query<ISaveFile<IIdInfo | IEgoInfo>, { saveId: string, saveMode: SaveMode }>({
            query: ({ saveId, saveMode }) =>
                `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}?includeSkill=true`,
            transformResponse: unwrapData<ISaveFile<IIdInfo | IEgoInfo>>,
        }),
        createSave: builder.mutation<ISaveFile<CardInfo>, { saveMode: SaveMode, save: ISaveFile<CardInfo> }>({
            query: ({ saveMode, save }) => ({ url: `/${getSaveEndpoint(saveMode)}`, method: 'POST', body: save }),
            transformResponse: unwrapData<ISaveFile<CardInfo>>,
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        updateSave: builder.mutation<ISaveFile<CardInfo>, { saveMode: SaveMode, save: ISaveFile<CardInfo>, expectedSaveTime?: string }>({
            query: ({ saveMode, save, expectedSaveTime }) => ({ url: `/${getSaveEndpoint(saveMode)}`, method: 'PUT', body: { ...save, expectedSaveTime } }),
            transformResponse: unwrapData<ISaveFile<CardInfo>>,
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        getSaveSummary: builder.query<ISaveFile<null>, { saveId: string, saveMode: SaveMode }>({
            query: ({ saveId, saveMode }) => `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}`,
            transformResponse: unwrapData<ISaveFile<null>>,
            providesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        shareSave: builder.mutation<ISaveFile<null>, { saveMode: SaveMode, saveId: string, newCode?: boolean }>({
            query: ({ saveMode, saveId, newCode = false }) => ({ url: `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}/Share?newCode=${newCode}`, method: 'POST' }),
            transformResponse: unwrapData<ISaveFile<null>>,
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        unshareSave: builder.mutation<ISaveFile<null>, { saveMode: SaveMode, saveId: string }>({
            query: ({ saveMode, saveId }) => ({ url: `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}/Share`, method: 'DELETE' }),
            transformResponse: unwrapData<ISaveFile<null>>,
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        renameSave: builder.mutation<ISaveFile<CardInfo>, { saveMode: SaveMode, saveId: string, name: string }>({
            query: ({ saveMode, saveId, name }) => ({ url: `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}/name`, method: 'PATCH', body: { name } }),
            transformResponse: unwrapData<ISaveFile<CardInfo>>,
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        deleteSave: builder.mutation<void, { saveMode: SaveMode, saveId: string }>({
            query: ({ saveMode, saveId }) => ({ url: `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}`, method: 'DELETE' }),
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
    }),
})

export const {
    useGetSaveListQuery, useGetSaveQuery, useLazyGetSaveQuery,
    useCreateSaveMutation, useUpdateSaveMutation, useDeleteSaveMutation,
    useGetSaveSummaryQuery, useShareSaveMutation, useUnshareSaveMutation,
} = SaveInfoApi
