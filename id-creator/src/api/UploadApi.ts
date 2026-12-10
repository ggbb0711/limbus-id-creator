import { BaseApi } from "api/BaseApi"
import { unwrapData } from "api/unwrapData"
import IResponse from "types/IResponse"
import { UploadItem, UploadTicket } from "utils/image/uploadImages"

export const UploadApi = BaseApi.injectEndpoints({
    endpoints: (builder) => ({
        createUploads: builder.mutation<UploadTicket[], UploadItem[]>({
            query: (items) => ({ url: "/Uploads", method: "POST", body: { items } }),
            transformResponse: (response: IResponse<{ items: UploadTicket[] }>) => unwrapData(response).items,
        }),
    }),
})

export const { useCreateUploadsMutation } = UploadApi
