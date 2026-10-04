
import React from 'react';
import CustomSelect from '../CustomSelect';
import { ParticipantLists, AssignmentHistory } from '../../lib/types';

interface AssignmentSelectProps {
    path: string;
    listKey: keyof ParticipantLists;
    value: string;
    onChange: (val: string) => void;
    lists: ParticipantLists;
    history: AssignmentHistory;
    isReadOnly: boolean;
}

interface MobilePartContainerProps {
    title?: string;
    children?: React.ReactNode;
    iconClass?: string;
}

// Styled components for Mobile - Compact Modern Aesthetic
const MobilePartContainer: React.FC<MobilePartContainerProps> = ({ title, children, iconClass }) => (
    <div style={{ 
        backgroundColor: 'var(--card-bg-color)', 
        padding: '12px 14px', 
        marginBottom: '10px', 
        borderRadius: '12px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
        border: '1px solid var(--border-color)',
        transition: 'all 0.15s ease',
    }}>
        {title && (
            <div style={{ 
                fontSize: '0.86rem', 
                fontWeight: '700', 
                color: 'var(--text-color)', 
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                lineHeight: 1.25,
                borderBottom: '1px solid var(--border-color)',
                paddingBottom: '8px'
            }}>
                {iconClass && (
                    <div style={{ 
                        backgroundColor: 'var(--input-bg)', 
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        color: 'var(--primary-color)',
                        flexShrink: 0
                    }}>
                        <i className={`${iconClass}`} style={{ fontSize:'0.75rem' }}></i>
                    </div>
                )}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
            </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {children}
        </div>
    </div>
);

export const ReadOnlyAssignment = ({ value, label }: { value?: string, label?: string }) => (
    <div style={{ 
        backgroundColor: 'var(--input-bg)', 
        border: '1px solid var(--border-color)', 
        borderRadius: '8px', 
        padding: '6px 10px', 
        width: '100%', 
        boxSizing: 'border-box' 
    }}>
        {label && <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-color-light)', fontWeight: '700', marginBottom: '2px', letterSpacing:'0.4px' }}>{label}</div>}
        <div style={{ fontSize: '0.85rem', fontWeight: '600', color: value ? 'var(--text-color)' : 'var(--text-color-light)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {value || '-'}
        </div>
    </div>
);

export const AssignmentSelect: React.FC<AssignmentSelectProps> = ({ value, onChange, lists, listKey, history, isReadOnly }) => {
    if (isReadOnly) return <ReadOnlyAssignment value={value} />;
    return <CustomSelect options={lists[listKey] || []} value={value} onChange={onChange} historyProvider={history} />;
};

export const MobileAssignmentRow: React.FC<{ label?: string; subLabel?: string; children: React.ReactNode; isSubItem?: boolean }> = ({ label, subLabel, children, isSubItem }) => (
    <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '3px', 
        paddingLeft: isSubItem ? '8px' : '0',
        borderLeft: isSubItem ? '2px solid var(--border-color)' : 'none'
    }}>
        {(label || subLabel) && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                {label && <div style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-color-light)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</div>}
                {subLabel && <div style={{ fontSize: '0.7rem', color: 'var(--text-color-light)', fontStyle: 'italic' }}>{subLabel}</div>}
            </div>
        )}
        <div style={{ width: '100%' }}>{children}</div>
    </div>
);

export const MobileParticipantPair: React.FC<{ 
    enc: string, ayu: string, 
    onEncChange: (v: string) => void, 
    onAyuChange: (v: string) => void,
    lists: ParticipantLists, history: AssignmentHistory, isReadOnly: boolean 
}> = ({ enc, ayu, onEncChange, onAyuChange, lists, history, isReadOnly }) => {
    if (isReadOnly) {
        return (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <ReadOnlyAssignment value={enc} label="Estudiante" />
                <ReadOnlyAssignment value={ayu} label="Ayudante" />
            </div>
        );
    }
    return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', backgroundColor: 'var(--bg-color)', padding: '8px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <div>
                <span style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-color-light)', display: 'block', marginBottom: '3px', textTransform:'uppercase' }}>Estudiante</span>
                <CustomSelect options={lists['publicadores'] || []} value={enc} onChange={onEncChange} historyProvider={history} />
            </div>
            <div>
                <span style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-color-light)', display: 'block', marginBottom: '3px', textTransform:'uppercase' }}>Ayudante</span>
                <CustomSelect options={lists['publicadores'] || []} value={ayu} onChange={onAyuChange} historyProvider={history} />
            </div>
        </div>
    );
};

export { MobilePartContainer };
