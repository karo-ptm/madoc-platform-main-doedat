// declarations.d.ts
// Dit vertelt TypeScript dat .png bestanden legitieme modules zijn om te importeren
declare module '*.png' {
  const value: string;
  export default value;
}

declare module '*.css' {
  const content: Record<string, string>;
  export default content;
}