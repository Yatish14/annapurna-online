// Sound files imported into the video's code come through as their URL
declare module "*.wav" {
  const src: string;
  export default src;
}
