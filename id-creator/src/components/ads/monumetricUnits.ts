export enum MonumetricUnit {
    HeaderInScreen = "6fed49e0-eb99-4a93-81ca-2d6f0607a09f",
    FooterInScreen = "912858ba-a632-41c7-818d-7b7f56d3ac76",
    MiddleSidebar = "c750b71e-37bb-4995-a481-920799b9353b",
    StickySidebar = "348cb614-bdd7-41c9-9861-133a34a91c3b",
    PillarLeft = "13ef552a-7d8d-4556-a950-4a4ce8a060d8",
}

export const MONUMETRIC_UNIT_MEDIA: Partial<Record<MonumetricUnit, string>> = {
    [MonumetricUnit.StickySidebar]: "(min-width: 1100px)",
    [MonumetricUnit.PillarLeft]: "(min-width: 1840px)",
}
