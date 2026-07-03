import React, { useState, useRef } from 'react';
import { 
  ArrowLeft, Mail, Phone, Globe, MapPin, Building2, Calendar, Clock, Plus, 
  Trash2, Edit2, Download, Upload, Printer, ExternalLink, FileText, CheckCircle2, 
  User, Check, X, Tag, AlertCircle, File, Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Customer, CustomerStatus, CustomerStage } from '../types';

export interface NoteEntry {
  id: string;
  author: string;
  text: string;
  date: string;
  time: string;
}

export interface DocumentEntry {
  id: string;
  name: string;
  size: string;
  uploadedAt: string;
  url: string; // Base64 or object URL or placeholder
}

export interface TimelineEntry {
  id: string;
  event: string;
  timestamp: string;
  details: string;
}

export interface ActivityEntry {
  id: string;
  description: string;
  timestamp: string;
}

export interface FollowUpEntry {
  id: string;
  type: 'last' | 'next';
  date: string;
  time: string;
  followUpType?: string; // Call, Email, Meeting, WhatsApp, etc.
  summary?: string; // Discussion Summary or Purpose
  status?: string; // Completed, Pending, Cancelled, Rescheduled
  addedBy?: string;
  reminder?: string;
  purpose?: string;
  assignedTo?: string;
  currentStage?: string;
}

interface CustomerDetailsViewProps {
  customer: Customer;
  onBack: () => void;
  onEditCustomer: (updated: Customer) => void;
  onDeleteCustomer: (id: string) => void;
  onTriggerEditForm: (cust: Customer) => void;
}

// Helper to parse notes, documents, timelines, and activities packaged inside the sheets notes string
function parseCustomerNotesPayload(notesStr: string, customer: Customer) {
  try {
    if (notesStr && (notesStr.startsWith('{') || notesStr.startsWith('['))) {
      const parsed = JSON.parse(notesStr);
      if (parsed && typeof parsed === 'object') {
        return {
          notes: Array.isArray(parsed.notes) ? parsed.notes : [],
          documents: Array.isArray(parsed.documents) ? parsed.documents : [],
          timeline: Array.isArray(parsed.timeline) ? parsed.timeline : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : []
        };
      }
    }
  } catch (e) {
    // Fail-safe to treat notesStr as legacy plain text
  }

  // Legacies fallback
  const fallbackNotes: NoteEntry[] = [];
  if (notesStr && notesStr.trim() !== '') {
    fallbackNotes.push({
      id: 'legacy-note-0',
      author: customer.owner || 'Marcus Chen',
      text: notesStr,
      date: customer.createdAt || new Date().toISOString().split('T')[0],
      time: '12:00 PM'
    });
  }

  const defaultTimeline: TimelineEntry[] = [
    {
      id: 'legacy-time-1',
      event: 'Customer Onboarded',
      timestamp: customer.createdAt || new Date().toISOString().split('T')[0],
      details: `Account registered in central ledger by ${customer.owner || 'Marcus Chen'}.`
    }
  ];

  const defaultActivities: ActivityEntry[] = [
    {
      id: 'legacy-act-1',
      description: 'Created Customer profile',
      timestamp: customer.createdAt || new Date().toISOString().split('T')[0]
    }
  ];

  return {
    notes: fallbackNotes,
    documents: [
      { id: 'doc-std-1', name: 'Sales_Proposal_Template.pdf', size: '420 KB', uploadedAt: customer.createdAt || '2026-06-15', url: '#' },
      { id: 'doc-std-2', name: 'Discovery_Call_Summary.docx', size: '1.2 MB', uploadedAt: customer.createdAt || '2026-06-15', url: '#' }
    ],
    timeline: defaultTimeline,
    activities: defaultActivities
  };
}

// Helper to parse follow-ups safely
function parseLastFollowUpPayload(lastFUStr: string, customer: Customer): FollowUpEntry | null {
  try {
    if (lastFUStr && lastFUStr.startsWith('{')) {
      return JSON.parse(lastFUStr);
    }
  } catch (e) {}

  if (lastFUStr && lastFUStr.trim() !== '' && lastFUStr !== 'N/A') {
    return {
      id: 'legacy-last-fu',
      type: 'last',
      date: lastFUStr,
      time: '10:00 AM',
      followUpType: 'Call',
      summary: 'Completed general touchpoint review with client.',
      status: 'Completed',
      addedBy: customer.salesExecutive || 'Elena Rostova'
    };
  }
  return null;
}

function parseNextFollowUpPayload(nextFUStr: string, customer: Customer): FollowUpEntry | null {
  try {
    if (nextFUStr && nextFUStr.startsWith('{')) {
      return JSON.parse(nextFUStr);
    }
  } catch (e) {}

  if (nextFUStr && nextFUStr.trim() !== '' && nextFUStr !== 'N/A') {
    return {
      id: 'legacy-next-fu',
      type: 'next',
      date: nextFUStr,
      time: '02:00 PM',
      reminder: '15 mins before',
      purpose: 'Standard system check-in and contract briefing',
      assignedTo: customer.salesExecutive || 'Elena Rostova',
      currentStage: customer.stage || 'Contacted'
    };
  }
  return null;
}

export default function CustomerDetailsView({
  customer,
  onBack,
  onEditCustomer,
  onDeleteCustomer,
  onTriggerEditForm
}: CustomerDetailsViewProps) {
  // Parsing the complex Sheets persistent payloads
  const extraData = parseCustomerNotesPayload(customer.notes || '', customer);
  const initialLastFU = parseLastFollowUpPayload(customer.lastFollowUp || '', customer);
  const initialNextFU = parseNextFollowUpPayload(customer.nextFollowUp || '', customer);

  // Component React States
  const [notesList, setNotesList] = useState<NoteEntry[]>(extraData.notes);
  const [docsList, setDocsList] = useState<DocumentEntry[]>(extraData.documents);
  const [timelineList, setTimelineList] = useState<TimelineEntry[]>(extraData.timeline);
  const [activitiesList, setActivitiesList] = useState<ActivityEntry[]>(extraData.activities);

  const [lastFollowUp, setLastFollowUp] = useState<FollowUpEntry | null>(initialLastFU);
  const [nextFollowUp, setNextFollowUp] = useState<FollowUpEntry | null>(initialNextFU);

  // Modal / forms UI states
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpModalMode, setFollowUpModalMode] = useState<'add' | 'edit' | 'reschedule'>('add');
  
  // Follow up form states
  const [fuDate, setFuDate] = useState('');
  const [fuTime, setFuTime] = useState('10:00 AM');
  const [fuType, setFuType] = useState('Call');
  const [fuSummary, setFuSummary] = useState('');
  const [fuReminder, setFuReminder] = useState('15 mins before');
  const [fuAssigned, setFuAssigned] = useState(customer.salesExecutive || 'Elena Rostova');

  // Stage & Status Inline Quick Changers
  const [isStageDropdownOpen, setIsStageDropdownOpen] = useState(false);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);

  // Document Upload File ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  // Dynamic helper to serialize and push all notes/documents payload changes to Google Sheets
  const saveAllCustomerPayloads = (
    newNotes: NoteEntry[], 
    newDocs: DocumentEntry[], 
    newTimeline: TimelineEntry[], 
    newActivities: ActivityEntry[],
    updatedLastFU?: FollowUpEntry | null,
    updatedNextFU?: FollowUpEntry | null
  ) => {
    const serializedNotes = JSON.stringify({
      notes: newNotes,
      documents: newDocs,
      timeline: newTimeline,
      activities: newActivities
    });

    const finalLastFU = updatedLastFU !== undefined ? updatedLastFU : lastFollowUp;
    const finalNextFU = updatedNextFU !== undefined ? updatedNextFU : nextFollowUp;

    const updatedCustomer: Customer = {
      ...customer,
      notes: serializedNotes,
      lastFollowUp: finalLastFU ? JSON.stringify(finalLastFU) : '',
      nextFollowUp: finalNextFU ? JSON.stringify(finalNextFU) : ''
    };

    onEditCustomer(updatedCustomer);
  };

  // --- ACTIONS 1: INLINE STAGE AND STATUS MUTATORS ---
  const handleStageChange = (newStage: CustomerStage) => {
    setIsStageDropdownOpen(false);
    
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Stage Changed',
      timestamp: timestamp.split(' ')[0],
      details: `Sales stage transitioned from "${customer.stage}" to "${newStage}".`
    };
    
    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: `Transitioned stage to ${newStage}`,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    const updatedCustomer: Customer = {
      ...customer,
      stage: newStage,
      notes: JSON.stringify({
        notes: notesList,
        documents: docsList,
        timeline: updatedTimeline,
        activities: updatedActivities
      })
    };

    onEditCustomer(updatedCustomer);
  };

  const handleStatusChange = (newStatus: CustomerStatus) => {
    setIsStatusDropdownOpen(false);

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Status Updated',
      timestamp: timestamp.split(' ')[0],
      details: `Client subscription status adjusted from "${customer.status}" to "${newStatus}".`
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: `Updated subscription status to ${newStatus}`,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    const updatedCustomer: Customer = {
      ...customer,
      status: newStatus,
      notes: JSON.stringify({
        notes: notesList,
        documents: docsList,
        timeline: updatedTimeline,
        activities: updatedActivities
      })
    };

    onEditCustomer(updatedCustomer);
  };

  // --- ACTIONS 2: NOTES OPERATIONS ---
  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];
    const timeStr = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    let updatedNotes = [...notesList];

    if (editingNoteId) {
      updatedNotes = notesList.map(n => n.id === editingNoteId ? { ...n, text: newNoteText, date: dateStr, time: timeStr } : n);
      setEditingNoteId(null);
    } else {
      const newNote: NoteEntry = {
        id: `note-${Date.now()}`,
        author: customer.owner || 'Elena Rostova',
        text: newNoteText,
        date: dateStr,
        time: timeStr
      };
      updatedNotes = [newNote, ...notesList];
    }

    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: editingNoteId ? 'Note Edited' : 'Notes Added',
      timestamp: dateStr,
      details: editingNoteId ? `Updated account note parameters.` : `Logged account brief: "${newNoteText.slice(0, 45)}..."`
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: editingNoteId ? 'Edited account note' : 'Added customer note',
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setNotesList(updatedNotes);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);
    setNewNoteText('');
    setIsAddingNote(false);

    saveAllCustomerPayloads(updatedNotes, docsList, updatedTimeline, updatedActivities);
  };

  const handleEditNoteStart = (note: NoteEntry) => {
    setEditingNoteId(note.id);
    setNewNoteText(note.text);
    setIsAddingNote(true);
  };

  const handleDeleteNote = (noteId: string) => {
    if (!confirm('Are you sure you want to delete this account note?')) return;

    const updatedNotes = notesList.filter(n => n.id !== noteId);
    
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];

    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Note Deleted',
      timestamp: dateStr,
      details: 'Removed account note card.'
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: 'Deleted account note',
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setNotesList(updatedNotes);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    saveAllCustomerPayloads(updatedNotes, docsList, updatedTimeline, updatedActivities);
  };

  // --- ACTIONS 3: DOCUMENTS OPERATIONS ---
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processUploadedFiles(files);
    }
  };

  const processUploadedFiles = (files: FileList) => {
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];

    const newDocs: DocumentEntry[] = [];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const sizeStr = file.size > 1024 * 1024 
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` 
        : `${Math.ceil(file.size / 1024)} KB`;

      // In real scenario, we'd read base64 or upload to server. Here we generate a simple simulated PDF url
      newDocs.push({
        id: `doc-${Date.now()}-${i}`,
        name: file.name,
        size: sizeStr,
        uploadedAt: dateStr,
        url: '#' // Simulated URL
      });
    }

    const updatedDocs = [...newDocs, ...docsList];
    
    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Uploaded Document',
      timestamp: dateStr,
      details: `Uploaded ${files.length} document(s): ${Array.from(files).map(f => f.name).join(', ')}`
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: `Uploaded document: ${files[0].name}`,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setDocsList(updatedDocs);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    saveAllCustomerPayloads(notesList, updatedDocs, updatedTimeline, updatedActivities);
  };

  const handleDeleteDoc = (docId: string, docName: string) => {
    if (!confirm(`Are you sure you want to permanently delete document "${docName}"?`)) return;

    const updatedDocs = docsList.filter(d => d.id !== docId);

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];

    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Document Deleted',
      timestamp: dateStr,
      details: `Deleted document archive: "${docName}"`
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: `Deleted document ${docName}`,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setDocsList(updatedDocs);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    saveAllCustomerPayloads(notesList, updatedDocs, updatedTimeline, updatedActivities);
  };

  // --- ACTIONS 4: FOLLOW-UP ACTIONS & MUTATIONS ---
  const handleOpenFollowUpModal = (mode: 'add' | 'edit' | 'reschedule') => {
    setFollowUpModalMode(mode);
    
    if (mode === 'add') {
      setFuDate(new Date(Date.now() + 86400000).toISOString().split('T')[0]); // Tomorrow
      setFuTime('10:00 AM');
      setFuType('Call');
      setFuSummary('');
    } else if (mode === 'edit' && nextFollowUp) {
      setFuDate(nextFollowUp.date);
      setFuTime(nextFollowUp.time || '10:00 AM');
      setFuType(nextFollowUp.followUpType || 'Call');
      setFuSummary(nextFollowUp.purpose || '');
      setFuReminder(nextFollowUp.reminder || '15 mins before');
    } else if (mode === 'reschedule' && nextFollowUp) {
      setFuDate(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
      setFuTime(nextFollowUp.time || '10:00 AM');
      setFuType(nextFollowUp.followUpType || 'Call');
      setFuSummary(nextFollowUp.purpose || '');
    }
    
    setIsFollowUpModalOpen(true);
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fuDate) return;

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];

    let updatedNext: FollowUpEntry | null = null;
    let updatedLast: FollowUpEntry | null = lastFollowUp;

    let eventType = 'Follow-up Added';
    let timelineDetails = '';
    let actDescription = '';

    if (followUpModalMode === 'add') {
      updatedNext = {
        id: `fu-${Date.now()}`,
        type: 'next',
        date: fuDate,
        time: fuTime,
        followUpType: fuType,
        purpose: fuSummary,
        reminder: fuReminder,
        assignedTo: fuAssigned,
        currentStage: customer.stage
      };
      eventType = 'Follow-up Added';
      timelineDetails = `Scheduled next ${fuType} follow-up on ${fuDate} at ${fuTime}.`;
      actDescription = `Scheduled next follow-up for ${fuDate}`;
    } else if (followUpModalMode === 'edit') {
      updatedNext = {
        id: nextFollowUp?.id || `fu-${Date.now()}`,
        type: 'next',
        date: fuDate,
        time: fuTime,
        followUpType: fuType,
        purpose: fuSummary,
        reminder: fuReminder,
        assignedTo: fuAssigned,
        currentStage: customer.stage
      };
      eventType = 'Customer Edited';
      timelineDetails = `Modified pending follow-up details. New target: ${fuDate}`;
      actDescription = `Modified next follow-up details`;
    } else if (followUpModalMode === 'reschedule') {
      updatedNext = {
        id: nextFollowUp?.id || `fu-${Date.now()}`,
        type: 'next',
        date: fuDate,
        time: fuTime,
        followUpType: fuType,
        purpose: fuSummary,
        reminder: fuReminder,
        assignedTo: fuAssigned,
        currentStage: customer.stage
      };
      eventType = 'Follow-up Rescheduled';
      timelineDetails = `Rescheduled next follow-up to ${fuDate} at ${fuTime}. Reason: ${fuSummary || 'Client request'}`;
      actDescription = `Rescheduled follow-up to ${fuDate}`;
    }

    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: eventType,
      timestamp: dateStr,
      details: timelineDetails
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: actDescription,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setNextFollowUp(updatedNext);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);
    setIsFollowUpModalOpen(false);

    saveAllCustomerPayloads(notesList, docsList, updatedTimeline, updatedActivities, updatedLast, updatedNext);
  };

  const handleMarkFollowUpCompleted = () => {
    if (!nextFollowUp) return;

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];

    // Transfer Next to Last
    const updatedLast: FollowUpEntry = {
      id: `fu-last-${Date.now()}`,
      type: 'last',
      date: nextFollowUp.date,
      time: nextFollowUp.time,
      followUpType: nextFollowUp.followUpType,
      summary: nextFollowUp.purpose || 'Spoke with customer regarding SLA proposals.',
      status: 'Completed',
      addedBy: nextFollowUp.assignedTo || customer.salesExecutive || 'Elena Rostova'
    };

    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Follow-up Completed',
      timestamp: dateStr,
      details: `Completed scheduled ${nextFollowUp.followUpType} from ${nextFollowUp.date}. Note: ${updatedLast.summary}`
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: `Marked follow-up on ${nextFollowUp.date} as Completed`,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setLastFollowUp(updatedLast);
    setNextFollowUp(null);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    saveAllCustomerPayloads(notesList, docsList, updatedTimeline, updatedActivities, updatedLast, null);
  };

  const handleCancelFollowUp = () => {
    if (!nextFollowUp) return;
    if (!confirm('Are you sure you want to cancel this scheduled follow-up meeting?')) return;

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const dateStr = timestamp.split(' ')[0];

    const newT: TimelineEntry = {
      id: `time-${Date.now()}`,
      event: 'Follow-up Cancelled',
      timestamp: dateStr,
      details: `Cancelled scheduled ${nextFollowUp.followUpType} from ${nextFollowUp.date}.`
    };

    const newAct: ActivityEntry = {
      id: `act-${Date.now()}`,
      description: `Cancelled scheduled follow-up from ${nextFollowUp.date}`,
      timestamp: timestamp
    };

    const updatedTimeline = [newT, ...timelineList];
    const updatedActivities = [newAct, ...activitiesList];

    setNextFollowUp(null);
    setTimelineList(updatedTimeline);
    setActivitiesList(updatedActivities);

    saveAllCustomerPayloads(notesList, docsList, updatedTimeline, updatedActivities, lastFollowUp, null);
  };

  // --- ACTIONS 5: PRINT AND EXPORT ---
  const handlePrintCustomer = () => {
    window.print();
  };

  const handleExportCustomer = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
      customer,
      notesHistory: notesList,
      documentsArchive: docsList,
      interactionTimeline: timelineList,
      activitiesHistory: activitiesList,
      lastFollowUp,
      nextFollowUp
    }, null, 2));
    
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${customer.fullName.replace(/\s+/g, '_')}_CRM_Profile.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Drag and drop events for file uploads
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processUploadedFiles(files);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }} 
      animate={{ opacity: 1, y: 0 }} 
      exit={{ opacity: 0, y: -15 }}
      className="space-y-6 print:p-0"
    >
      {/* HEADER CONTROLS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-900 pb-5 print:hidden">
        <button 
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer font-bold uppercase tracking-wider"
        >
          <ArrowLeft className="w-4 h-4 text-yellow-400" /> Back to Ledger
        </button>
        
        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => onTriggerEditForm(customer)}
            className="flex items-center gap-1 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-zinc-850"
          >
            <Edit2 className="w-3.5 h-3.5 text-yellow-400" /> Edit Customer
          </button>
          
          <button
            onClick={handlePrintCustomer}
            className="flex items-center gap-1 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-zinc-850"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-400" /> Print Profile
          </button>

          <button
            onClick={handleExportCustomer}
            className="flex items-center gap-1 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-zinc-850"
          >
            <Download className="w-3.5 h-3.5 text-yellow-400" /> Export JSON
          </button>

          <button
            onClick={() => {
              if (confirm(`Are you absolutely sure you want to permanently delete customer card for ${customer.fullName}?`)) {
                onDeleteCustomer(customer.id);
                onBack();
              }
            }}
            className="flex items-center gap-1 px-3 py-1.5 bg-red-950/25 hover:bg-red-950/60 text-red-400 border border-red-900/20 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Customer
          </button>
        </div>
      </div>

      {/* DETAILED CRM WORKSPACE GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT COLUMN: PROFILE CARD AND METADATA */}
        <div className="space-y-6 lg:col-span-1">
          
          {/* SECTION 1 - CUSTOMER PROFILE CARD */}
          <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl text-center space-y-4 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-yellow-400"></div>
            
            <div className="flex flex-col items-center">
              {/* Avatar Initial */}
              <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-yellow-400 to-amber-500 text-black flex items-center justify-center font-black text-2xl uppercase tracking-wider shadow-lg border-4 border-black mb-3">
                {customer.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              
              <h2 className="text-xl font-black text-white leading-tight">{customer.fullName}</h2>
              <p className="text-xs text-zinc-400 font-medium mt-1">{customer.companyName || 'Private Account'}</p>
              <p className="text-[10px] text-zinc-600 font-mono mt-1">ID: {customer.id}</p>
            </div>

            {/* Stage Badge & Status Badges */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
              {/* Interactive Stage Badge */}
              <div className="relative">
                <button 
                  onClick={() => setIsStageDropdownOpen(!isStageDropdownOpen)}
                  className={`px-3 py-1 text-[10px] font-black rounded-full font-mono uppercase tracking-wide border flex items-center gap-1 cursor-pointer transition-all hover:border-yellow-400/40 ${
                    customer.stage === 'New' ? 'bg-blue-950/30 text-blue-400 border-blue-900/20' :
                    customer.stage === 'Contacted' ? 'bg-sky-950/30 text-sky-400 border-sky-900/20' :
                    customer.stage === 'Qualified' ? 'bg-indigo-950/30 text-indigo-400 border-indigo-900/20' :
                    customer.stage === 'Proposal Sent' ? 'bg-purple-950/30 text-purple-400 border-purple-900/20' :
                    customer.stage === 'Negotiation' ? 'bg-amber-950/30 text-amber-400 border-amber-900/20' :
                    customer.stage === 'Won' ? 'bg-emerald-950/30 text-emerald-400 border-emerald-900/20' :
                    customer.stage === 'Lost' ? 'bg-rose-950/30 text-rose-400 border-rose-900/20' :
                    'bg-zinc-900 text-zinc-400 border-zinc-800'
                  }`}
                >
                  Stage: {customer.stage || 'New'} <Tag className="w-3 h-3" />
                </button>
                
                {isStageDropdownOpen && (
                  <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-44 bg-zinc-950 border border-zinc-900 rounded-xl p-1.5 shadow-2xl z-50 text-left space-y-0.5">
                    <p className="text-[9px] text-zinc-500 font-mono font-bold uppercase p-1.5 border-b border-zinc-900">Change Sales Stage</p>
                    {['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold'].map((stg) => (
                      <button
                        key={stg}
                        onClick={() => handleStageChange(stg as CustomerStage)}
                        className={`w-full text-left text-[11px] px-2 py-1 rounded hover:bg-zinc-900 hover:text-white cursor-pointer transition-colors font-medium flex items-center justify-between ${
                          customer.stage === stg ? 'text-yellow-400' : 'text-zinc-400'
                        }`}
                      >
                        {stg} {customer.stage === stg && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Interactive Status Badge */}
              <div className="relative">
                <button
                  onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
                  className={`px-3 py-1 text-[10px] font-black rounded-full font-mono uppercase tracking-wide border flex items-center gap-1 cursor-pointer transition-all hover:border-yellow-400/40 ${
                    customer.status === 'Active' ? 'bg-emerald-950/30 text-emerald-400 border-emerald-900/20' :
                    customer.status === 'Prospect' ? 'bg-amber-950/30 text-amber-400 border-amber-900/20' :
                    'bg-zinc-900 text-zinc-400 border-zinc-800'
                  }`}
                >
                  {customer.status || 'Prospect'} <Tag className="w-3 h-3" />
                </button>

                {isStatusDropdownOpen && (
                  <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-40 bg-zinc-950 border border-zinc-900 rounded-xl p-1.5 shadow-2xl z-50 text-left space-y-0.5">
                    <p className="text-[9px] text-zinc-500 font-mono font-bold uppercase p-1.5 border-b border-zinc-900">Change Status</p>
                    {['Active', 'Prospect', 'Inactive'].map((st) => (
                      <button
                        key={st}
                        onClick={() => handleStatusChange(st as CustomerStatus)}
                        className={`w-full text-left text-[11px] px-2 py-1 rounded hover:bg-zinc-900 hover:text-white cursor-pointer transition-colors font-medium flex items-center justify-between ${
                          customer.status === st ? 'text-yellow-400' : 'text-zinc-400'
                        }`}
                      >
                        {st} {customer.status === st && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Details Strip */}
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-900/60 text-left font-mono text-xs">
              <div>
                <p className="text-[9px] text-zinc-500 uppercase tracking-wide">Owner</p>
                <p className="text-zinc-300 font-bold mt-0.5 truncate">{customer.owner || 'Marcus Chen'}</p>
              </div>
              <div>
                <p className="text-[9px] text-zinc-500 uppercase tracking-wide">Executive</p>
                <p className="text-zinc-300 font-bold mt-0.5 truncate">{customer.salesExecutive || 'Elena Rostova'}</p>
              </div>
              <div>
                <p className="text-[9px] text-zinc-500 uppercase tracking-wide">Priority</p>
                <p className="mt-0.5">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                    customer.priority === 'High' ? 'bg-red-950/40 text-red-400 border border-red-900/10' :
                    customer.priority === 'Medium' ? 'bg-yellow-950/40 text-yellow-400 border border-yellow-900/10' :
                    'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}>
                    {customer.priority || 'Medium'}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-[9px] text-zinc-500 uppercase tracking-wide">Industry</p>
                <p className="text-zinc-300 font-bold mt-0.5 truncate">{customer.industry || 'AI & Robotics'}</p>
              </div>
            </div>
          </div>

          {/* SECTION 2 - CONTACT INFORMATION */}
          <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5 pb-2.5 border-b border-zinc-900">
              <User className="w-4 h-4" /> Contact Information
            </h3>
            
            <div className="space-y-3.5 text-xs font-mono">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">Email Address</p>
                  <a href={`mailto:${customer.email}`} className="text-zinc-300 hover:text-yellow-400 transition-colors font-bold block truncate max-w-[200px]">
                    {customer.email || 'N/A'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">Phone Number</p>
                  <a href={`tel:${customer.phone}`} className="text-zinc-300 hover:text-yellow-400 transition-colors font-bold block">
                    {customer.phone || 'N/A'}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">Alternative Phone</p>
                  <span className="text-zinc-300 font-bold block">{customer.alternativePhone || 'N/A'}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">Website</p>
                  {customer.companyWebsite ? (
                    <a href={customer.companyWebsite.startsWith('http') ? customer.companyWebsite : `https://${customer.companyWebsite}`} target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:underline flex items-center gap-1 font-bold truncate max-w-[190px]">
                      {customer.companyWebsite} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-zinc-500">Not configured</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3 - ADDRESS */}
          <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5 pb-2.5 border-b border-zinc-900">
              <MapPin className="w-4 h-4" /> Client Address
            </h3>
            
            <div className="space-y-3 text-xs font-mono">
              <div>
                <p className="text-[9px] text-zinc-500 uppercase leading-none">Registered Location</p>
                <p className="text-zinc-300 font-bold mt-1.5 leading-relaxed">{customer.address || 'No street address registered'}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">City</p>
                  <p className="text-zinc-300 font-bold mt-1 truncate">{customer.city || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">State / Province</p>
                  <p className="text-zinc-300 font-bold mt-1 truncate">{customer.state || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">Country</p>
                  <p className="text-zinc-300 font-bold mt-1 truncate">{customer.country || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-zinc-500 uppercase leading-none">Postal Code</p>
                  <p className="text-zinc-300 font-bold mt-1 truncate">{customer.postalCode || 'N/A'}</p>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMNS: DETAIL TABS, NOTES, FOLLOWUP, DOCUMENTS, TIMELINE */}
        <div className="space-y-6 lg:col-span-2">
          
          {/* SECTION 5 - FOLLOW-UP INFORMATION */}
          <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4 relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-900 pb-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Follow-Up Operations
              </h3>
              
              <button
                onClick={() => handleOpenFollowUpModal('add')}
                className="flex items-center gap-1 px-3 py-1 bg-yellow-400 hover:bg-yellow-300 text-black rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Follow-up
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Last Follow-up card */}
              <div className="bg-zinc-900/30 border border-zinc-900 p-4.5 rounded-2xl space-y-2 relative">
                <div className="flex justify-between items-center pb-2 border-b border-zinc-900/60">
                  <span className="text-[10px] text-zinc-500 font-mono font-bold uppercase tracking-wider">Last Follow-up</span>
                  <span className="text-[9px] bg-emerald-950/30 text-emerald-400 border border-emerald-900/20 px-2 py-0.5 rounded font-mono uppercase font-black">LOGGED</span>
                </div>
                
                {lastFollowUp ? (
                  <div className="space-y-2.5 pt-1 text-xs">
                    <div className="flex justify-between items-center text-zinc-400 font-mono text-[11px]">
                      <span className="flex items-center gap-1 font-bold text-white"><Calendar className="w-3.5 h-3.5 text-yellow-400" /> {lastFollowUp.date}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-zinc-500" /> {lastFollowUp.time}</span>
                    </div>
                    <div className="font-mono text-[11px] text-zinc-400 space-y-1 bg-zinc-950/30 p-2.5 rounded-lg border border-zinc-900/40">
                      <p><strong className="text-zinc-500 uppercase text-[9px] block">Channel / Type</strong> {lastFollowUp.followUpType || 'Call'}</p>
                      <p className="mt-1.5"><strong className="text-zinc-500 uppercase text-[9px] block">Discussion Brief</strong> {lastFollowUp.summary || 'Consultation summary.'}</p>
                      <p className="mt-1.5"><strong className="text-zinc-500 uppercase text-[9px] block">Added By</strong> {lastFollowUp.addedBy || 'Elena Rostova'}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500 font-mono py-6 text-center">No completed historical follow-ups recorded.</p>
                )}
              </div>

              {/* Next Follow-up card */}
              <div className="bg-zinc-900/30 border border-zinc-900 p-4.5 rounded-2xl space-y-2 relative">
                <div className="flex justify-between items-center pb-2 border-b border-zinc-900/60">
                  <span className="text-[10px] text-zinc-500 font-mono font-bold uppercase tracking-wider">Next Follow-up</span>
                  {nextFollowUp ? (
                    <span className="text-[9px] bg-yellow-400/10 text-yellow-400 border border-yellow-400/20 px-2 py-0.5 rounded font-mono uppercase font-black animate-pulse">SCHEDULED</span>
                  ) : (
                    <span className="text-[9px] bg-zinc-900 text-zinc-500 border border-zinc-850 px-2 py-0.5 rounded font-mono uppercase">NONE</span>
                  )}
                </div>

                {nextFollowUp ? (
                  <div className="space-y-2.5 pt-1 text-xs">
                    <div className="flex justify-between items-center text-zinc-300 font-mono text-[11px]">
                      <span className="flex items-center gap-1 font-bold text-yellow-400"><Calendar className="w-3.5 h-3.5" /> {nextFollowUp.date}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-zinc-400" /> {nextFollowUp.time}</span>
                    </div>
                    
                    <div className="font-mono text-[11px] text-zinc-400 space-y-1 bg-zinc-950/30 p-2.5 rounded-lg border border-zinc-900/40">
                      <p><strong className="text-zinc-500 uppercase text-[9px] block">Purpose</strong> {nextFollowUp.purpose || 'Strategic briefing'}</p>
                      <p className="mt-1.5"><strong className="text-zinc-500 uppercase text-[9px] block">Assigned To</strong> {nextFollowUp.assignedTo || 'Elena Rostova'}</p>
                      <p className="mt-1.5"><strong className="text-zinc-500 uppercase text-[9px] block">Stage</strong> {nextFollowUp.currentStage || 'Contacted'}</p>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2 flex-wrap">
                      <button
                        onClick={handleMarkFollowUpCompleted}
                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-0.5"
                      >
                        <Check className="w-3 h-3" /> Complete
                      </button>
                      
                      <button
                        onClick={() => handleOpenFollowUpModal('reschedule')}
                        className="px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-850 rounded text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Reschedule
                      </button>

                      <button
                        onClick={handleCancelFollowUp}
                        className="px-2 py-1 bg-red-950/30 hover:bg-red-950/60 text-red-400 rounded text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-[11px] text-zinc-500 font-mono">No active pending follow-up scheduled.</p>
                    <button
                      onClick={() => handleOpenFollowUpModal('add')}
                      className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-850 rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      + Schedule Now
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 4 - BUSINESS INFORMATION */}
          <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5 pb-2.5 border-b border-zinc-900">
              <Building2 className="w-4 h-4" /> Commercial & Business Parameters
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
              <div className="bg-zinc-900/20 p-3 rounded-xl border border-zinc-900/60 space-y-1">
                <span className="text-[9px] text-zinc-500 uppercase font-black block">Lead Acquisition Source</span>
                <span className={`inline-block px-2 py-0.5 text-[9px] font-bold rounded font-mono border ${
                  customer.leadSource === 'Website' ? 'bg-indigo-950/30 text-indigo-400 border-indigo-900/20' :
                  customer.leadSource === 'Referral' ? 'bg-emerald-950/30 text-emerald-400 border-emerald-900/20' :
                  customer.leadSource === 'LinkedIn' ? 'bg-blue-950/30 text-blue-400 border-blue-900/20' :
                  customer.leadSource === 'Facebook' ? 'bg-sky-950/30 text-sky-400 border-sky-900/20' :
                  customer.leadSource === 'Google Ads' ? 'bg-yellow-950/30 text-yellow-400 border-yellow-900/20' :
                  customer.leadSource === 'Cold Call' ? 'bg-orange-950/30 text-orange-400 border-orange-900/20' :
                  'bg-purple-950/30 text-purple-400 border-purple-900/20'
                }`}>
                  {customer.leadSource || 'Website'}
                </span>
              </div>

              <div className="bg-zinc-900/20 p-3 rounded-xl border border-zinc-900/60 space-y-1">
                <span className="text-[9px] text-zinc-500 uppercase font-black block">Assigned CRM Owner</span>
                <span className="text-zinc-300 font-bold">{customer.owner || 'Marcus Chen'}</span>
              </div>

              <div className="bg-zinc-900/20 p-3 rounded-xl border border-zinc-900/60 space-y-1">
                <span className="text-[9px] text-zinc-500 uppercase font-black block">Onboarding Registered Date</span>
                <span className="text-zinc-400 font-bold">{customer.createdAt || '2026-06-15'}</span>
              </div>

              <div className="bg-zinc-900/20 p-3 rounded-xl border border-zinc-900/60 space-y-1">
                <span className="text-[9px] text-zinc-500 uppercase font-black block">Last Profile Update</span>
                <span className="text-yellow-400 font-bold">{(customer as any).updatedAt || customer.createdAt || '2026-06-15'}</span>
              </div>
            </div>
          </div>

          {/* TWO-COLUMN GRID FOR NOTES & DOCUMENTS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* SECTION 7 - NOTES WORKSPACE */}
            <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5">
                  <FileText className="w-4 h-4" /> Strategic Notes
                </h3>
                
                {!isAddingNote && (
                  <button
                    onClick={() => { setEditingNoteId(null); setNewNoteText(''); setIsAddingNote(true); }}
                    className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-yellow-400 rounded transition-colors cursor-pointer"
                    title="Add new note"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>

              <AnimatePresence mode="wait">
                {isAddingNote ? (
                  <motion.form 
                    initial={{ opacity: 0, y: 5 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    exit={{ opacity: 0 }}
                    onSubmit={handleAddNoteSubmit} 
                    className="space-y-2.5 pt-1"
                  >
                    <textarea
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Write CRM consultation notes, client feedbacks..."
                      className="w-full h-24 bg-zinc-900/60 border border-zinc-800 text-white rounded-xl p-2.5 text-xs outline-none focus:border-yellow-400/50 resize-none font-sans"
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => { setIsAddingNote(false); setEditingNoteId(null); }}
                        className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 rounded text-[10px] font-mono cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-yellow-400 hover:bg-yellow-300 text-black rounded text-[10px] font-black uppercase tracking-wider cursor-pointer"
                      >
                        {editingNoteId ? 'Save Update' : 'Publish Note'}
                      </button>
                    </div>
                  </motion.form>
                ) : (
                  <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {notesList.map((n) => (
                      <div key={n.id} className="bg-zinc-900/20 border border-zinc-900 p-3 rounded-xl space-y-1.5 group">
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-[10px] text-zinc-500 font-bold font-mono">{n.author || 'Elena Rostova'}</span>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleEditNoteStart(n)} className="p-0.5 text-zinc-500 hover:text-yellow-400 transition-colors">
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button onClick={() => handleDeleteNote(n.id)} className="p-0.5 text-zinc-500 hover:text-red-400 transition-colors">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-zinc-300 text-[11px] leading-relaxed break-words">{n.text}</p>
                        <p className="text-[8.5px] text-zinc-600 font-mono text-right">{n.date} &bull; {n.time}</p>
                      </div>
                    ))}
                    {notesList.length === 0 && (
                      <p className="text-[11px] text-zinc-500 font-mono py-10 text-center">No strategic notes logged. Add one to start.</p>
                    )}
                  </div>
                )}
              </AnimatePresence>
            </div>

            {/* SECTION 8 - DOCUMENTS ARCHIVE */}
            <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5">
                  <File className="w-4 h-4" /> Document Vault
                </h3>
                
                <button
                  onClick={handleUploadClick}
                  className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-yellow-400 rounded transition-colors cursor-pointer"
                  title="Upload physical document"
                >
                  <Upload className="w-4 h-4" />
                </button>
              </div>

              {/* Hidden file selector input */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                multiple
                className="hidden"
                accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.zip"
              />

              {/* Drag and Drop Box */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={handleUploadClick}
                className={`border border-dashed p-4 rounded-2xl text-center cursor-pointer transition-all ${
                  dragOver 
                    ? 'border-yellow-400 bg-yellow-400/5' 
                    : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/10'
                }`}
              >
                <Upload className="w-5 h-5 mx-auto text-zinc-500 mb-1.5" />
                <p className="text-[10px] text-zinc-400 font-mono">Drag files here or click to upload</p>
                <p className="text-[8px] text-zinc-600 font-mono mt-0.5">PDF, DOCX, XLSX, PNG, JPG (Max 10MB)</p>
              </div>

              {/* Document List */}
              <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                {docsList.map((d) => (
                  <div key={d.id} className="flex items-center justify-between bg-zinc-900/20 border border-zinc-900 p-2.5 rounded-xl text-xs font-mono">
                    <div className="flex items-center gap-2 truncate max-w-[70%]">
                      <FileText className="w-4 h-4 text-yellow-400 shrink-0" />
                      <div className="truncate">
                        <p className="text-zinc-300 font-bold truncate text-[11px] leading-tight" title={d.name}>{d.name}</p>
                        <p className="text-[8.5px] text-zinc-600 font-mono mt-0.5">{d.size} &bull; Uploaded {d.uploadedAt}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button 
                        onClick={() => alert(`Opening preview of ${d.name}... (Simulated web environment)`)}
                        className="p-1 hover:bg-zinc-850 text-zinc-500 hover:text-zinc-300 rounded transition-colors cursor-pointer"
                        title="View Document"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <a 
                        href={`data:text/plain;charset=utf-8,${encodeURIComponent("CRM Simulated Document Blob content for " + d.name)}`}
                        download={d.name}
                        className="p-1 hover:bg-zinc-850 text-zinc-500 hover:text-yellow-400 rounded transition-colors cursor-pointer block"
                        title="Download Document"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button 
                        onClick={() => handleDeleteDoc(d.id, d.name)}
                        className="p-1 hover:bg-zinc-850 text-zinc-500 hover:text-red-400 rounded transition-colors cursor-pointer"
                        title="Delete Document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {docsList.length === 0 && (
                  <p className="text-[11px] text-zinc-500 font-mono py-6 text-center">No documents uploaded under client archive.</p>
                )}
              </div>
            </div>

          </div>

          {/* TWO-COLUMN GRID: LIFECYCLE TIMELINE & RAW SYSTEM ACTIVITIES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* SECTION 6 - CUSTOMER TIMELINE */}
            <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5 pb-2.5 border-b border-zinc-900">
                <Calendar className="w-4 h-4" /> Account Lifecycle Timeline
              </h3>

              <div className="relative border-l border-zinc-900 ml-3 pl-4 space-y-4 max-h-60 overflow-y-auto font-mono text-xs pr-1">
                {timelineList.map((t) => (
                  <div key={t.id} className="relative">
                    {/* Ring Bullet */}
                    <div className="absolute -left-[21.5px] top-1 w-2.5 h-2.5 bg-yellow-400 rounded-full border-2 border-black ring-2 ring-zinc-900"></div>
                    
                    <div className="space-y-0.5">
                      <span className="text-[8.5px] text-zinc-500 font-bold uppercase">{t.timestamp}</span>
                      <h4 className="text-[11px] font-bold text-white leading-tight">{t.event}</h4>
                      <p className="text-[10px] text-zinc-400 leading-relaxed">{t.details}</p>
                    </div>
                  </div>
                ))}
                {timelineList.length === 0 && (
                  <p className="text-[11px] text-zinc-500 py-10 text-center pl-0">No chronological touchpoints logged.</p>
                )}
              </div>
            </div>

            {/* SECTION 9 - SYSTEM ACTIVITY LOG */}
            <div className="backdrop-blur-xl bg-zinc-950/40 border border-zinc-900 p-6 rounded-3xl shadow-xl space-y-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 font-mono flex items-center gap-1.5 pb-2.5 border-b border-zinc-900">
                <CheckCircle2 className="w-4 h-4" /> Technical Activity Log
              </h3>

              <div className="space-y-2.5 max-h-60 overflow-y-auto font-mono text-xs pr-1">
                {activitiesList.map((act) => (
                  <div key={act.id} className="bg-zinc-900/10 border border-zinc-900/60 px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-zinc-300 leading-snug">{act.description}</span>
                    <span className="text-[8.5px] text-zinc-500 shrink-0 font-bold">{act.timestamp.split(' ')[1] || act.timestamp}</span>
                  </div>
                ))}
                {activitiesList.length === 0 && (
                  <p className="text-[11px] text-zinc-500 py-10 text-center">No system operations tracked.</p>
                )}
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* MODAL WINDOW: ADD/EDIT/RESCHEDULE FOLLOW-UP */}
      {isFollowUpModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-zinc-950 border border-zinc-900 w-full max-w-md rounded-3xl p-6 shadow-2xl relative space-y-4"
          >
            <button 
              onClick={() => setIsFollowUpModalOpen(false)}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-sm font-black font-mono uppercase tracking-wider text-yellow-400 pb-2 border-b border-zinc-900">
              {followUpModalMode === 'add' ? 'Schedule Next Follow-Up' : 
               followUpModalMode === 'edit' ? 'Modify Pending Follow-Up' : 
               'Reschedule Follow-Up Meeting'}
            </h3>

            <form onSubmit={handleFollowUpSubmit} className="space-y-4 text-xs font-mono text-left">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] text-zinc-500 uppercase font-black">Date</label>
                  <input
                    type="date"
                    required
                    value={fuDate}
                    onChange={(e) => setFuDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-yellow-400/50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] text-zinc-500 uppercase font-black">Time Slot</label>
                  <select
                    value={fuTime}
                    onChange={(e) => setFuTime(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-yellow-400/50"
                  >
                    <option value="09:00 AM">09:00 AM</option>
                    <option value="10:00 AM">10:00 AM</option>
                    <option value="11:00 AM">11:00 AM</option>
                    <option value="12:00 PM">12:00 PM</option>
                    <option value="01:00 PM">01:00 PM</option>
                    <option value="02:00 PM">02:00 PM</option>
                    <option value="03:00 PM">03:00 PM</option>
                    <option value="04:00 PM">04:00 PM</option>
                    <option value="05:00 PM">05:00 PM</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] text-zinc-500 uppercase font-black">Follow-up Medium</label>
                  <select
                    value={fuType}
                    onChange={(e) => setFuType(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-yellow-400/50"
                  >
                    <option value="Call">Phone Call</option>
                    <option value="Email">Email Thread</option>
                    <option value="Meeting">Video Consultation</option>
                    <option value="WhatsApp">WhatsApp Brief</option>
                    <option value="In-Person">In-Person Meeting</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] text-zinc-500 uppercase font-black">Alert Notification</label>
                  <select
                    value={fuReminder}
                    onChange={(e) => setFuReminder(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-yellow-400/50"
                  >
                    <option value="15 mins before">15 mins before</option>
                    <option value="30 mins before">30 mins before</option>
                    <option value="1 hour before">1 hour before</option>
                    <option value="1 day before">1 day before</option>
                    <option value="None">No alert</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] text-zinc-500 uppercase font-black">Assigned Commercial Lead</label>
                <select
                  value={fuAssigned}
                  onChange={(e) => setFuAssigned(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-850 text-white rounded-xl px-3 py-2 text-xs outline-none focus:border-yellow-400/50"
                >
                  <option value="Elena Rostova">Elena Rostova</option>
                  <option value="Marcus Chen">Marcus Chen</option>
                  <option value="Sarah Connor">Sarah Connor</option>
                  <option value="Habeeb Rahman">Habeeb Rahman</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] text-zinc-500 uppercase font-black">
                  {followUpModalMode === 'reschedule' ? 'Reason for Rescheduling' : 'Agenda / Purpose'}
                </label>
                <textarea
                  value={fuSummary}
                  onChange={(e) => setFuSummary(e.target.value)}
                  placeholder={followUpModalMode === 'reschedule' ? "Client request, schedule clash..." : "Detail follow-up agenda briefing..."}
                  className="w-full h-16 bg-zinc-900 border border-zinc-850 text-white rounded-xl p-2.5 text-xs outline-none focus:border-yellow-400/50 resize-none font-sans"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-black uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
              >
                {followUpModalMode === 'add' ? 'Confirm and Schedule' : 'Save Changes'}
              </button>
            </form>
          </motion.div>
        </div>
      )}

    </motion.div>
  );
}
