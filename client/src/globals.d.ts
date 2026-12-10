declare module "*.css";
declare module "*.jpg";
declare module "*.jpeg";
declare module "*.png";
declare module "*.webp";
declare module "*.txt" {
  const url: string;
  export default url;
}
