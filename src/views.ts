export const views = ["general", "throne", "mortal"] as const;
export type Perspective = (typeof views)[number];
