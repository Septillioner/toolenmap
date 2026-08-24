import React, { useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';

interface DockedPanelProps {
    title: string;
    tabIcon: React.ReactNode;
    tabTitle?: string;
    defaultOpen?: boolean;
    children: React.ReactNode;
}

const DockedPanel: React.FC<DockedPanelProps> = ({
    title,
    tabIcon,
    tabTitle,
    defaultOpen = false,
    children,
}) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div
            style={{
                position: 'absolute',
                top: '50%',
                right: 0,
                transform: 'translateY(-50%)',
                zIndex: 900,
                display: 'flex',
                alignItems: 'stretch',
                fontFamily: 'system-ui, sans-serif',
            }}
        >
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                title={tabTitle ?? title}
                style={{
                    width: '28px',
                    minHeight: '80px',
                    alignSelf: 'center',
                    background: 'rgba(20, 20, 30, 0.85)',
                    backdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRight: isOpen ? 'none' : '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: isOpen ? '10px 0 0 10px' : '10px 0 0 10px',
                    color: isOpen ? '#4db2ff' : 'white',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px 4px',
                    transition: 'all 0.2s ease',
                }}
            >
                <ChevronLeft
                    size={14}
                    style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                    }}
                />
                {tabIcon}
            </button>

            <div
                style={{
                    width: isOpen ? '180px' : '0px',
                    height: '40vh',
                    minHeight: '280px',
                    maxHeight: '480px',
                    overflow: 'hidden',
                    background: 'rgba(20, 20, 25, 0.9)',
                    backdropFilter: 'blur(20px)',
                    border: isOpen ? '1px solid rgba(255, 255, 255, 0.15)' : 'none',
                    borderRight: 'none',
                    borderRadius: '12px 0 0 12px',
                    boxShadow: isOpen ? '0 10px 40px rgba(0, 0, 0, 0.5)' : 'none',
                    transition: 'width 0.25s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    color: 'white',
                }}
            >
                {isOpen && (
                    <>
                        <div
                            style={{
                                padding: '10px 12px',
                                background: 'rgba(255, 255, 255, 0.05)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                                fontSize: '12px',
                                fontWeight: 500,
                                flexShrink: 0,
                            }}
                        >
                            <span>{title}</span>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    color: 'rgba(255,255,255,0.6)',
                                    cursor: 'pointer',
                                    padding: '2px',
                                    display: 'flex',
                                }}
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
                            {children}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default DockedPanel;
