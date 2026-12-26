import React from "react";
import type { Metadata } from "next";
import NewPostPage from "features/post/newPostPage/NewPostPage";
import { initialSaveFrom } from "features/post/utils/newPost";

export const metadata: Metadata = {
    title: "Create a post",
    robots: { index: false },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
    return <NewPostPage initialSave={initialSaveFrom(await searchParams)}/>
}
