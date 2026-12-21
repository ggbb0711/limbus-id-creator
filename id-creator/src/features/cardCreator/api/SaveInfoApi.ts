import { appConfig } from "config/env.client";
import { BaseApi } from "api/BaseApi";
import { SaveMode } from "features/cardCreator/constants";
import { ISaveFile, ISaveList } from "features/cardCreator/types/ISaveFile";
import { IIdInfo } from "features/cardCreator/types/IIdInfo";
import { CardInfo } from "features/cardCreator/types/CardInfo";
import { IEgoInfo } from "features/cardCreator/types/IEgoInfo";
import { unwrapData } from "api/unwrapData";

function getSaveEndpoint(saveMode: SaveMode): string {
    return saveMode === 'ID' ? 'SaveIDInfo' : 'SaveEGOInfo'
}
function getSaveTag(saveMode: SaveMode): 'SaveIDInfo' | 'SaveEGOInfo' {
    return saveMode === 'ID' ? 'SaveIDInfo' : 'SaveEGOInfo'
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
        renameSave: builder.mutation<ISaveFile<CardInfo>, { saveMode: SaveMode, saveId: string, name: string }>({
            query: ({ saveMode, saveId, name }) => ({ url: `/${getSaveEndpoint(saveMode)}/${encodeURIComponent(saveId)}/name`, method: 'PATCH', body: { name } }),
            transformResponse: unwrapData<ISaveFile<CardInfo>>,
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
        deleteSave: builder.mutation<void, { saveMode: SaveMode, saveId: string }>({
            query: ({ saveMode, saveId }) => ({
                url: `/${getSaveEndpoint(saveMode)}`,
                method: 'DELETE',
                headers: { 'Content-type': 'application/json' },
                body: JSON.stringify(saveId),
            }),
            invalidatesTags: (result, error, { saveMode }) => [getSaveTag(saveMode)],
        }),
    }),
})

export const {
    useGetSaveListQuery, useGetSaveQuery, useLazyGetSaveQuery,
    useCreateSaveMutation, useUpdateSaveMutation, useDeleteSaveMutation,
} = SaveInfoApi
