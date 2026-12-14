/**
 * Saves text as a file through the browser's own download, with no server round trip: the recovery codes exist only
 * in this page and must not be sent anywhere to be turned into a file.
 */
export function downloadTextFile(fileName: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    // Revoked on the next turn: some browsers start the download only after the click handler returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
