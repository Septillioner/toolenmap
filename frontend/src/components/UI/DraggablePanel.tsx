import React, { useRef } from 'react';
import Draggable from 'react-draggable';
import { X } from 'lucide-react';
import './DraggablePanel.css';

type DraggablePanelVariant = 'default' | 'wide';

interface DraggablePanelProps {
    title: string;
    onClose: () => void;
    isOpen: boolean;
    /** 'wide' opts into the table-sized shell used by data-heavy tools. */
    variant?: DraggablePanelVariant;
    children: React.ReactNode;
}

const WIDE_MODIFIER_CLASS = 'draggable-panel--wide';

const DraggablePanel: React.FC<DraggablePanelProps> = ({
    title,
    onClose,
    isOpen,
    variant = 'default',
    children,
}) => {
    const nodeRef = useRef(null);

    if (!isOpen) return null;

    const panelClassName = variant === 'wide'
        ? `draggable-panel ${WIDE_MODIFIER_CLASS}`
        : 'draggable-panel';

    return (
        <Draggable nodeRef={nodeRef} handle=".panel-header" bounds="parent">
            <div ref={nodeRef} className={panelClassName}>
                <div className="panel-header">
                    <span>{title}</span>
                    <button onClick={onClose} className="panel-close-btn">
                        <X size={16} />
                    </button>
                </div>
                <div className="panel-content">
                    {children}
                </div>
            </div>
        </Draggable>
    );
};

export default DraggablePanel;
