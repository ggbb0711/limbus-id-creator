import { BaseApi } from "api/BaseApi";
import IResponse from "types/IResponse";
import { IPost } from "features/post/types/IPost";
import { toPostDisplayCard } from "features/post/utils/toPostDisplayCard";
import { buildPostsQuery } from "features/post/api/buildPostsQuery";
import { GetPostsParams, ICreatePostBody, IUpdatePostBody } from "features/post/types/PostRequests";
import { IPostList } from "features/post/types/IPostList";
import { unwrapData } from "api/unwrapData";
import { postApiPath } from "utils/postUrl";


export const transformPostsResponse = (response: IResponse<IPostList<IPost>>): IPostList => ({
    list: response.data.list.map(toPostDisplayCard),
    total: response.data.total,
})

export const PostApi = BaseApi.injectEndpoints({
    endpoints: (builder) => ({
        getPosts: builder.query<IPostList, GetPostsParams>({
            query: (params) => `/Post?${buildPostsQuery(params)}`,
            transformResponse: transformPostsResponse,
            providesTags: ['Posts'],
        }),

        getPost: builder.query<IPost, string>({
            query: (postKey) => postApiPath(postKey) ?? `/Post/Code/${encodeURIComponent(postKey)}`,
            transformResponse: unwrapData<IPost>,
            providesTags: (result) => result ? [{ type: 'Post', id: result.id }] : [],
        }),

        createPost: builder.mutation<IPost, ICreatePostBody>({
            query: (body) => ({
                url: '/Post',
                method: 'POST',
                body,
            }),
            transformResponse: unwrapData<IPost>,
            invalidatesTags: ['Posts', 'Save'],
        }),

        updatePost: builder.mutation<IPost, { id: string, body: IUpdatePostBody }>({
            query: ({ id, body }) => ({
                url: `/Post/${encodeURIComponent(id)}`,
                method: 'PUT',
                body,
            }),
            transformResponse: unwrapData<IPost>,
            invalidatesTags: (result, error, { id }) => [{ type: 'Post', id }, 'Posts', 'Save'],
        }),

        deletePost: builder.mutation<string, string>({
            query: (id) => ({
                url: `/Post/${encodeURIComponent(id)}`,
                method: 'DELETE',
            }),
            transformResponse: unwrapData<string>,
            invalidatesTags: (result, error, id) => [{ type: 'Post', id }, 'Posts', 'Save'],
        }),
    }),
})

export const {
    useGetPostsQuery, useGetPostQuery, useCreatePostMutation, useUpdatePostMutation, useDeletePostMutation,
} = PostApi
