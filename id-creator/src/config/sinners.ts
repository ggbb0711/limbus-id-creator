export const SINNER_DEFINITIONS = [
    { key: "Yi_Sang", tagName: "Yi Sang", label: "Yi Sang", colorVar: "--Yi-Sang-color" },
    { key: "Faust", tagName: "Faust", label: "Faust", colorVar: "--Faust-color" },
    { key: "Don_Quixote", tagName: "Don Quixote", label: "Don Quixote", colorVar: "--Don-color" },
    { key: "Ryoshu", tagName: "Ryoshu", label: "Ryōshū", colorVar: "--Ryōshū-color" },
    { key: "Meursault", tagName: "Meursault", label: "Meursault", colorVar: "--Meursault-color" },
    { key: "Hong_Lu", tagName: "Hong Lu", label: "Hong Lu", colorVar: "--Hong-Lu-color" },
    { key: "Heathcliff", tagName: "Heathcliff", label: "Heathcliff", colorVar: "--Heathcliff-color" },
    { key: "Ishmael", tagName: "Ishmael", label: "Ishmael", colorVar: "--Ishmael-color" },
    { key: "Sinclair", tagName: "Sinclair", label: "Sinclair", colorVar: "--Sinclair-color" },
    { key: "Rodion", tagName: "Rodion", label: "Rodion", colorVar: "--Rodya-color" },
    { key: "Outis", tagName: "Outis", label: "Outis", colorVar: "--Outis-color" },
    { key: "Gregor", tagName: "Gregor", label: "Gregor", colorVar: "--Gregor-color" },
] as const

export type SinnerKey = typeof SINNER_DEFINITIONS[number]["key"]

export const sinnerIconSrc = (key: SinnerKey) => `/Images/sinner-icon/${key}_Icon.webp`
