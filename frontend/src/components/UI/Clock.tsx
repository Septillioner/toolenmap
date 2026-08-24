import React, { useState, useEffect } from 'react';

const Clock: React.FC = () => {
    const [time, setTime] = useState<Date>(new Date());

    useEffect(() => {
        const timer = setInterval(() => {
            setTime(new Date());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    const formatTime = (date: Date) => {
        return date.toISOString().split('T')[1].split('.')[0] + ' UTC';
    };

    const formatDate = (date: Date) => {
        return date.toUTCString().split(' ').slice(0, 4).join(' ');
    };

    return (
        <div style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(10px)',
            padding: '10px 20px',
            borderRadius: '8px',
            color: '#fff',
            fontFamily: "'Courier New', Courier, monospace", // Monospace for technical look
            border: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: '12px',
            zIndex: 1000,
            pointerEvents: 'none', // Allow clicking through if needed
            userSelect: 'none'
        }}>
            <div style={{ fontSize: '1rem', fontWeight: 'bold', color: '#4db2ff' }}>
                {formatTime(time)}
            </div>
            <div style={{ fontSize: '1rem', color: '#e0e0e0' }}>
                {formatDate(time)}
            </div>
        </div>
    );
};

export default Clock;
