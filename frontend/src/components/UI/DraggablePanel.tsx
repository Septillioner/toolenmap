import React, { useRef } from 'react';
import Draggable from 'react-draggable';
import { X } from 'lucide-react';
import './DraggablePanel.css';

interface DraggablePanelProps {
    title: string;
    onClose: () => void;
    isOpen: boolean;
    children: React.ReactNode;
}

const DraggablePanel: React.FC<DraggablePanelProps> = ({ title, onClose, isOpen, children }) => {
    const nodeRef = useRef(null);

    if (!isOpen) return null;

    return (
        <Draggable nodeRef={nodeRef} handle=".panel-header" bounds="parent">
            <div ref={nodeRef} className="draggable-panel">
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
