/** Preview metadata for a web page, whichever source it came from. */
export interface LinkMetadata {
  title: string;
  image: string | null;
  publisher: string;
  description: string | null;
  url: string;
}
