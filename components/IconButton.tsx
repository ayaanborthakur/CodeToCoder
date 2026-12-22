import React from 'react';

export interface IconButtonProps {
    onClick: () => void;
    disabled?: boolean;
    title?: string;
    icon: React.ReactNode;
    label: string;
    variant?: 'default' | 'primary' | 'secondary';
    className?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({ 
    onClick, 
    disabled, 
    title, 
    icon, 
    label, 
    variant = 'default',
    className = ''
}) => {
    // Text buttons: the icon only shows when there is no label to read.
    const baseStyles = "no-hover inline-flex items-center gap-1.5 h-8 px-3 text-[0.8125rem] font-medium rounded-md disabled:opacity-50 disabled:cursor-not-allowed border";

    const variants = {
        default: "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 border-gray-200 dark:border-gray-700",
        primary: "text-[#1A1206] bg-amber-500 hover:bg-amber-400 border-transparent font-semibold",
        secondary: "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 border-gray-200 dark:border-gray-700",
    };

    return (
        <button
            onClick={onClick}
            disabled={disabled}
            title={title}
            aria-label={label ? undefined : title}
            className={`${baseStyles} ${variants[variant]} ${className}`}
        >
            {label ? label : icon}
        </button>
    );
};