import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PageHeader } from './ui';
import type { PlaygroundFile } from '../types';
import { toPng } from 'html-to-image';
import { ConfirmationModal } from './ConfirmationModal';

interface PlaygroundDashboardProps {
    files: PlaygroundFile[];
    onNewFile: (name: string) => void;
    onOpenFile: (fileId: string) => void;
    onDeleteFile: (fileId: string) => void;
    onRenameFile: (fileId: string, newName: string) => void;
    onImportFile: () => void;
    lastActiveFileId?: string | null;
    onResume?: (fileId: string) => void;
}

// Helper function to format relative time
const timeAgo = (timestamp: number): string => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString();
};

export const PlaygroundDashboard: React.FC<PlaygroundDashboardProps> = ({
    files,
    onNewFile,
    onOpenFile,
    onDeleteFile,
    onRenameFile,
    lastActiveFileId,
    onResume,
    onImportFile
}) => {
    // Local processing of files to handle renaming
    const [fileToRename, setFileToRename] = useState<PlaygroundFile | null>(null);
    const [newFileName, setNewFileName] = useState('');
    const [isCreatingFile, setIsCreatingFile] = useState(false);
    const [createFileName, setCreateFileName] = useState('');
    const [fileToDelete, setFileToDelete] = useState<PlaygroundFile | null>(null);
    const [isSharing, setIsSharing] = useState<string | null>(null);

    useEffect(() => {
        if (fileToRename) {
            setNewFileName(fileToRename.name);
        }
    }, [fileToRename]);

    const handleRename = useCallback(() => {
        if (fileToRename && newFileName.trim() !== '') {
            onRenameFile(fileToRename.id, newFileName.trim());
            setFileToRename(null);
            setNewFileName('');
        }
    }, [fileToRename, newFileName, onRenameFile]);

    const handleCreateNew = useCallback(() => {
        setCreateFileName('Untitled.py');
        setIsCreatingFile(true);
    }, []);

    const confirmCreateNew = useCallback(() => {
        if (!createFileName.trim()) return;
        
        let name = createFileName.trim();
        if (!name.endsWith('.py')) name += '.py';
        
        // Simple client-side duplicate check
        if (files.some(f => f.name === name)) {
             // If duplicate, append timestamp or counter (simplified logic here, ideally show error)
             // For now, let's just let it proceed or user can rename.
             // But to be safe, let's append a number if creating "Untitled.py" specifically
             if (name === 'Untitled.py') {
                 let counter = 1;
                 while (files.some(f => f.name === name)) {
                     name = `Untitled ${counter}.py`;
                     counter++;
                 }
             }
        }

        onNewFile(name);
        setIsCreatingFile(false);
        setCreateFileName('');
    }, [createFileName, files, onNewFile]);

    const lastActiveFile = useMemo(() =>
        files.find(f => f.id === lastActiveFileId),
        [files, lastActiveFileId]
    );

    const shareRef = React.useRef<HTMLDivElement>(null);
    const [shareData, setShareData] = useState<{ name: string; content: string } | null>(null);

    const handleShare = async (file: PlaygroundFile) => {
        setIsSharing(file.id);
        setShareData({ name: file.name, content: file.content || "# No content" });
        
        // Wait longer for render to ensure fonts/layout are stable
        await new Promise(resolve => setTimeout(resolve, 500));

        if (!shareRef.current) {
            console.error("Share ref not found after wait");
            setIsSharing(null);
            return;
        }

        try {
            // optimized options to prevent hanging and CORS errors
            const dataUrl = await toPng(shareRef.current, { 
                cacheBust: true, 
                backgroundColor: '#0f172a',
                fontEmbedCSS: '',
                pixelRatio: 1, 
                skipAutoScale: true
            });

            const blob = await (await fetch(dataUrl)).blob();
            const imageFile = new File([blob], `${file.name}.png`, { type: 'image/png' });

            if (navigator.share) {
                await navigator.share({
                    title: `Code2Coder: ${file.name}`,
                    text: `Check out my python code "${file.name}" on Code2Coder! 🐍`,
                    files: [imageFile],
                });
            } else {
                // Fallback to download
                const link = document.createElement('a');
                link.download = `${file.name}.png`;
                link.href = dataUrl;
                link.click();
            }
        } catch (error) {
            // Ignore errors (like user cancelling share) to prevent annoying popups
            console.error("Failed to generate share image:", error);
        } finally {
            setIsSharing(null);
            setShareData(null);
        }
    };

    return (
        <div className="h-full w-full bg-gray-50 dark:bg-gray-900 flex flex-col px-4 sm:px-6 py-6 sm:py-8 animate-fade-in overflow-y-auto">
            {fileToDelete && (
                <ConfirmationModal
                    isOpen={!!fileToDelete}
                    onClose={() => setFileToDelete(null)}
                    onConfirm={() => {
                        onDeleteFile(fileToDelete.id);
                        setFileToDelete(null);
                    }}
                    title="Delete File"
                    message={`Are you sure you want to delete "${fileToDelete.name}"? This cannot be undone.`}
                />
            )}

            {isCreatingFile && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full p-6 shadow-2xl animate-scale-in border border-gray-200 dark:border-gray-700">
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Create New File</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Enter a name for your Python script.</p>
                        <input
                            type="text"
                            value={createFileName}
                            onChange={(e) => setCreateFileName(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-cyan-500 outline-none mb-6"
                            autoFocus
                            placeholder="script.py"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    confirmCreateNew();
                                }
                            }}
                        />
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setIsCreatingFile(false)}
                                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmCreateNew}
                                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#1A1206] rounded-lg transition-colors font-semibold"
                                disabled={!createFileName.trim()}
                            >
                                Create File
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {fileToRename && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full p-6 shadow-2xl animate-scale-in border border-gray-200 dark:border-gray-700">
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Rename File</h3>
                        <input
                            type="text"
                            value={newFileName}
                            onChange={(e) => setNewFileName(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-cyan-500 outline-none mb-6"
                            autoFocus
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    handleRename();
                                }
                            }}
                        />
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setFileToRename(null)}
                                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRename}
                                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#1A1206] rounded-lg transition-colors font-semibold"
                            >
                                Rename
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="w-full space-y-6">
                <PageHeader
                    title="Playground"
                    description={`Write and run any Python you like. ${files.length} ${files.length === 1 ? 'file' : 'files'} saved.`}
                    actions={<>
                        <button onClick={onImportFile} className="no-hover h-10 px-4 rounded-md border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">Import .py</button>
                        <button onClick={handleCreateNew} className="no-hover h-10 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-[#1A1206] text-sm font-semibold">New file</button>
                    </>}
                />

                {lastActiveFile && onResume && (
                    <button onClick={() => onResume(lastActiveFile.id)}
                        className="no-hover w-full text-left flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-gray-400 dark:hover:border-gray-600">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Pick up where you left off: <span className="font-mono text-gray-900 dark:text-white">{lastActiveFile.name}</span></span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">Open</span>
                    </button>
                )}

                <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-x-auto">
                    {files.length > 0 ? (
                        <table className="w-full border-collapse text-sm">
                            <thead>
                                <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-800">
                                    <th className="px-4 py-3 font-medium">File</th>
                                    <th className="py-3 font-medium w-40">Edited</th>
                                    <th className="px-4 py-3 w-64" />
                                </tr>
                            </thead>
                            <tbody>
                                {[...files].sort((a, b) => b.lastModified - a.lastModified).map(file => (
                                    <tr key={file.id} className="border-t first:border-t-0 border-gray-100 dark:border-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-800/40">
                                        <td className="px-4 py-3">
                                            <button onClick={() => onOpenFile(file.id)} className="no-hover font-mono text-gray-900 dark:text-white hover:underline underline-offset-2 truncate max-w-[28rem] text-left">{file.name}</button>
                                        </td>
                                        <td className="py-3 font-mono text-xs text-gray-500">{timeAgo(file.lastModified)}</td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-3 text-xs">
                                            <button onClick={() => setFileToRename(file)} className="no-hover text-gray-500 hover:text-gray-900 dark:hover:text-white">Rename</button>
                                            <button onClick={() => handleShare(file)} className="no-hover text-gray-500 hover:text-gray-900 dark:hover:text-white">{isSharing === file.id ? 'Sharing…' : 'Share image'}</button>
                                            <button onClick={() => setFileToDelete(file)} className="no-hover text-gray-500 hover:text-red-500">Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="px-4 py-8 text-center text-sm text-gray-500">No files yet. Make one with New file.</p>
                    )}
                </div>

                 {/* Hidden Share Container - Rendered Offscreen */}
                {shareData && (
                    <div 
                        ref={shareRef} 
                        className="fixed top-0 left-0 w-[800px] p-8 bg-[#0E0E10] text-white font-mono rounded-lg z-[-10]"
                        style={{ opacity: 0, pointerEvents: 'none' }} 
                    >
                        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-700">
                            <div>
                                <h1 className="text-2xl font-medium text-white">
                                    {shareData.name}
                                </h1>
                                <p className="text-slate-400 text-sm flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                    Code2Coder Playground
                                </p>
                            </div>
                        </div>
                        
                        <div className="relative">
                            {/* Line numbers column */}
                            <div className="absolute left-0 top-0 bottom-0 w-8 text-slate-600 text-right pr-3 select-none text-sm font-mono leading-6">
                                {shareData.content.split('\n').map((_, i) => (
                                    <div key={i}>{i + 1}</div>
                                ))}
                            </div>
                            
                            {/* Code content */}
                            <pre className="pl-10 text-sm font-mono leading-6 text-slate-300 overflow-x-hidden whitespace-pre-wrap">
                                {shareData.content}
                            </pre>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-700 flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <div className="text-xs text-slate-500">Generated with</div>
                                <div className="text-sm font-bold text-amber-400">code2coder</div>
                            </div>
                            <div className="text-xs text-slate-600">code2coder.org</div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};