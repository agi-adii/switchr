/**
 * Hands files from one page to the next inside the app, for example from the homepage
 * drop box to the tool that was picked. They stay in memory and are gone after a reload.
 */
let waiting: File[] = [];

export function setIncomingFiles(files: File[]): void {
  waiting = files;
}

export function takeIncomingFiles(): File[] {
  const files = waiting;
  waiting = [];
  return files;
}
