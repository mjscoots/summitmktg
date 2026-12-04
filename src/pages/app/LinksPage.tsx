import { lazy, Suspense, useState, useEffect } from 'react';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Link2, ArrowUpDown, Check, Phone, Calculator, Trash2, Edit2, Upload, Mail, DollarSign, Wrench, ClipboardList, TrendingUp, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { DragEndEvent } from '@dnd-kit/core';
import { StaticLinkCard } from '@/components/links/StaticLinkCard';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { PersonalLinksSection } from '@/components/links/PersonalLinksSection';



// Heavy tabs and drag and drop load only when they are opened.
const EarningsCalculator = lazy(() => import('@/components/EarningsCalculator'));
const VetCalculator = lazy(() => import('@/components/VetCalculator'));
const MyNextYearPay = lazy(() => import('@/components/money/MyNextYearPay'));
const FiberPayScaleTile = lazy(() => import('@/components/fiber/FiberPayScaleTile'));
const SortableLinkGroup = lazy(() => import('@/components/links/SortableLinkGroup'));

const TabFallback = () => <div className="h-40 rounded-xl bg-muted/20 animate-pulse" aria-busy="true" />;

/** Move one item inside a list (same result as dnd-kit's arrayMove). */
function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

interface ManagedLink {
  id: string;
  title: string;
  url: string;
  description: string | null;
  icon: string | null;
  target_role: string;
  category: string | null;
  display_order: number;
  is_active: boolean;
}

/** Group order on the Links tab. Rows with no category come first. */
const LINK_GROUPS = ['One Stop', 'Apps and setup', 'Pest sales training', 'Interviews', 'Recruiting'];


interface PhoneEntry {
  id: string;
  name: string;
  phone: string;
  label: string;
  display_order: number;
}

interface EmailEntry {
  id: string;
  name: string;
  email: string;
  label: string;
  display_order: number;
}

type PageTab = 'links' | 'phone-numbers' | 'emails' | 'calculators' | 'pay' | 'tools';

/** Normalize a phone number for display */
function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  // International number: keep as-is but clean up spaces
  if (trimmed.startsWith('+') && !trimmed.startsWith('+1')) {
    return trimmed.replace(/\s+/g, ' ');
  }
  // US number: format as (XXX) XXX-XXXX
  const digits = trimmed.replace(/\D/g, '');
  const d = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (d.length === 10) {
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
  return trimmed;
}

/** Check if phone input is valid (US 10-digit or international with +) */
function isValidPhone(raw: string): boolean {
  const trimmed = raw.trim();
  // International: must start with + and have at least 7 digits
  if (trimmed.startsWith('+')) {
    const digits = trimmed.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }
  // US: must have exactly 10 digits
  const digits = trimmed.replace(/\D/g, '');
  const d = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  return d.length === 10;
}

/** Phone number regex: matches patterns like +1 (801) 458-4775, 801-555-1234, 8015551234 */
const PHONE_REGEX = /(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/;

/** Extract phone number and name from a free-form line */
function extractPhoneFromLine(line: string): { name: string; phone: string } | null {
  const match = line.match(PHONE_REGEX);
  if (!match) return null;
  const rawPhone = match[0];
  if (!isValidPhone(rawPhone)) return null;
  const phone = normalizePhone(rawPhone);
  // Everything that's not the phone number is the name
  const name = line.replace(rawPhone, '').replace(/[,\t|→\->]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { name: name || 'Unknown', phone };
}

export default function LinksPage() {
  const { role } = useAuth();
  const isManagerUp = role === 'manager' || role === 'admin' || role === 'owner';
  const seesEverything = role === 'admin' || role === 'owner';
  const isAdmin = isManagerUp;


  const [links, setLinks] = useState<ManagedLink[]>([]);
  const [phones, setPhones] = useState<PhoneEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [phonesLoading, setPhonesLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingLink, setEditingLink] = useState<ManagedLink | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<PageTab>('links');
  const [calcTab, setCalcTab] = useState<'rookie' | 'veteran'>('rookie');

  // Link form state
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [targetRole, setTargetRole] = useState<string>('all');
  const [icon, setIcon] = useState('link');
  const [category, setCategory] = useState('');


  // Phone form state
  const [showAddPhone, setShowAddPhone] = useState(false);
  const [editingPhone, setEditingPhone] = useState<PhoneEntry | null>(null);
  const [phoneName, setPhoneName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneLabel, setPhoneLabel] = useState('General');

  // Email state
  const [emails, setEmails] = useState<EmailEntry[]>([]);
  const [emailsLoading, setEmailsLoading] = useState(true);
  const [showAddEmail, setShowAddEmail] = useState(false);
  const [editingEmail, setEditingEmail] = useState<EmailEntry | null>(null);
  const [emailName, setEmailName] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [emailLabel, setEmailLabel] = useState('General');

  // Mass upload state
  const [showMassUpload, setShowMassUpload] = useState(false);
  const [massUploadText, setMassUploadText] = useState('');
  const [massUploadType, setMassUploadType] = useState<'phones' | 'links'>('phones');

  const fetchLinks = async () => {
    const { data } = await supabase
      .from('managed_links')
      .select('*')
      .eq('link_scope', 'shared')
      .eq('is_active', true)
      .order('display_order', { ascending: true });
    setLinks((data as ManagedLink[]) || []);
    setLoading(false);
  };

  const fetchPhones = async () => {
    const { data } = await supabase
      .from('phone_numbers')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });
    setPhones((data as PhoneEntry[]) || []);
    setPhonesLoading(false);
  };

  const fetchEmails = async () => {
    const { data } = await (supabase as any)
      .from('managed_emails')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });
    setEmails((data as EmailEntry[]) || []);
    setEmailsLoading(false);
  };

  // Only the shared links load on open. Phones and emails load when their tab
  // (or the phone mass upload) is opened.
  const [phonesFetched, setPhonesFetched] = useState(false);
  const [emailsFetched, setEmailsFetched] = useState(false);
  useEffect(() => { fetchLinks(); }, []);
  useEffect(() => {
    if (!phonesFetched && isAdmin && (activeTab === 'phone-numbers' || showMassUpload)) {
      setPhonesFetched(true);
      fetchPhones();
    }
  }, [phonesFetched, isAdmin, activeTab, showMassUpload]);
  useEffect(() => {
    if (!emailsFetched && activeTab === 'emails') {
      setEmailsFetched(true);
      fetchEmails();
    }
  }, [emailsFetched, activeTab]);

  // The audience saved on a link decides who sees it. Admins and owners keep
  // seeing every shared row so they can manage the list.
  // #1291 / #1214: Mathew's Calendly is only for fresh rookie decision calls, so a
  // shared link to his Calendly is not shown to reps or managers. Owners and
  // admins still see the row so they can manage it. Nothing is deleted.
  const isMathewCalendly = (url: string) =>
    /^(https?:\/\/)?(www\.)?calendly\.com\/mathewjoyce(\/|\?|#|$)/i.test((url || '').trim());

  const filteredLinks = links.filter(l => {
    if (seesEverything) return true;
    if (isMathewCalendly(l.url)) return false;
    if (l.target_role === 'manager') return isManagerUp;
    if (l.target_role === 'rookie') return !isManagerUp;
    return true;
  });

  const linkGroups = [
    { name: 'Links', items: filteredLinks.filter(l => !l.category) },
    ...LINK_GROUPS.map(name => ({ name, items: filteredLinks.filter(l => l.category === name) })),
    ...Array.from(new Set(filteredLinks.map(l => l.category).filter((c): c is string => !!c && !LINK_GROUPS.includes(c))))
      .map(name => ({ name, items: filteredLinks.filter(l => l.category === name) })),
  ].filter(g => g.items.length > 0);

  // ── Link CRUD ──
  const resetForm = () => {
    setTitle(''); setUrl(''); setDescription(''); setTargetRole('all'); setIcon('link'); setCategory('');
    setEditingLink(null);
  };

  const handleSave = async () => {
    if (!title.trim() || !url.trim()) { toast.error('Title and URL are required'); return; }
    if (editingLink) {
      const { error } = await supabase
        .from('managed_links')
        .update({ title, url, description: description || null, target_role: targetRole, icon, category: category.trim() || null })
        .eq('id', editingLink.id);
      if (error) { toast.error('Failed to update link'); return; }
      toast.success('Link updated');
    } else {
      const { error } = await supabase
        .from('managed_links')
        .insert({ title, url, description: description || null, target_role: targetRole, icon, category: category.trim() || null, display_order: links.length });
      if (error) { toast.error('Failed to add link'); return; }
      toast.success('Link added');
    }
    resetForm();
    setShowAdd(false);
    fetchLinks();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('managed_links').update({ is_active: false }).eq('id', id);
    if (error) { toast.error('Failed to delete'); return; }
    toast.success('Link removed');
    fetchLinks();
  };

  const openEdit = (link: ManagedLink) => {
    setEditingLink(link);
    setTitle(link.title);
    setUrl(link.url);
    setDescription(link.description || '');
    setTargetRole(link.target_role);
    setIcon(link.icon || 'link');
    setCategory(link.category || '');
    setShowAdd(true);
  };


  // Dragging reorders inside one group only, reusing that group's own slots.
  const handleGroupDragEnd = async (groupItems: ManagedLink[], event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = groupItems.findIndex(l => l.id === active.id);
    const newIndex = groupItems.findIndex(l => l.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const slots = groupItems.map(l => l.display_order);
    const reordered = moveItem(groupItems, oldIndex, newIndex);
    const nextOrder = new Map(reordered.map((l, idx) => [l.id, slots[idx]]));
    setLinks(links
      .map(l => (nextOrder.has(l.id) ? { ...l, display_order: nextOrder.get(l.id)! } : l))
      .sort((a, b) => a.display_order - b.display_order));
    const results = await Promise.all(
      reordered.map((link, idx) =>
        supabase.from('managed_links').update({ display_order: slots[idx] }).eq('id', link.id)
      )
    );
    if (results.some(r => r.error)) { toast.error('Failed to save order'); fetchLinks(); }
  };


  // ── Phone CRUD ──
  const resetPhoneForm = () => {
    setPhoneName(''); setPhoneNumber(''); setPhoneLabel('General'); setEditingPhone(null);
  };

  const handleSavePhone = async () => {
    if (!phoneName.trim() || !phoneNumber.trim()) { toast.error('Name and number are required'); return; }
    if (!isValidPhone(phoneNumber)) { toast.error('Please enter a valid phone number'); return; }
    const normalized = normalizePhone(phoneNumber);
    if (editingPhone) {
      const { error } = await supabase
        .from('phone_numbers')
        .update({ name: phoneName, phone: normalized, label: phoneLabel })
        .eq('id', editingPhone.id);
      if (error) { toast.error('Failed to update'); return; }
      toast.success('Phone updated');
    } else {
      const { error } = await supabase
        .from('phone_numbers')
        .insert({ name: phoneName, phone: normalized, label: phoneLabel, display_order: phones.length });
      if (error) { toast.error('Failed to add'); return; }
      toast.success('Phone added');
    }
    resetPhoneForm();
    setShowAddPhone(false);
    fetchPhones();
  };

  const handleDeletePhone = async (id: string) => {
    const { error } = await supabase.from('phone_numbers').update({ is_active: false }).eq('id', id);
    if (error) { toast.error('Failed to delete'); return; }
    toast.success('Phone removed');
    fetchPhones();
  };

  // ── Mass Upload ──
  const handleMassUpload = async () => {
    const lines = massUploadText.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) { toast.error('No data to import'); return; }

    if (massUploadType === 'phones') {
      const entries: { name: string; phone: string; label: string; display_order: number }[] = [];
      const skipped: string[] = [];
      const existingNormalized = new Set(phones.map(p => normalizePhone(p.phone)));

      for (let i = 0; i < lines.length; i++) {
        const result = extractPhoneFromLine(lines[i]);
        if (!result) {
          skipped.push(lines[i]);
          continue;
        }
        // Duplicate detection
        if (existingNormalized.has(result.phone)) {
          // Update name for existing entry instead of creating duplicate
          const existing = phones.find(p => normalizePhone(p.phone) === result.phone);
          if (existing && result.name && result.name !== 'Unknown') {
            await supabase.from('phone_numbers').update({ name: result.name }).eq('id', existing.id);
          }
          continue;
        }
        existingNormalized.add(result.phone);
        entries.push({ name: result.name, phone: result.phone, label: 'General', display_order: phones.length + i });
      }

      if (entries.length === 0 && skipped.length === 0) {
        toast.info('All numbers already exist');
      } else if (entries.length === 0) {
        toast.error(`No valid phone numbers found. ${skipped.length} line(s) skipped.`);
      } else {
        const { error } = await supabase.from('phone_numbers').insert(entries);
        if (error) { toast.error('Upload failed'); return; }
        const msg = skipped.length > 0
          ? `${entries.length} added, ${skipped.length} invalid skipped`
          : `${entries.length} phone numbers added`;
        toast.success(msg);
      }
      fetchPhones();
    } else {
      const entries: { title: string; url: string; description: string | null; display_order: number }[] = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const parts = line.includes('\t') ? line.split('\t') : line.split(',');
        const title = parts[0]?.trim();
        const url = parts[1]?.trim();
        const description = parts[2]?.trim() || null;
        if (title && url && (url.startsWith('http') || url.startsWith('www'))) {
          entries.push({ title, url: url.startsWith('www') ? `https://${url}` : url, description, display_order: links.length + i });
        }
      }
      if (entries.length === 0) { toast.error('No valid entries found. Use format: Title, URL'); return; }
      const { error } = await supabase.from('managed_links').insert(entries);
      if (error) { toast.error('Upload failed'); return; }
      toast.success(`${entries.length} links added`);
      fetchLinks();
    }
    setMassUploadText('');
    setShowMassUpload(false);
  };

  // ── Email CRUD ──
  const resetEmailForm = () => {
    setEmailName(''); setEmailAddress(''); setEmailLabel('General'); setEditingEmail(null);
  };

  const handleSaveEmail = async () => {
    if (!emailName.trim() || !emailAddress.trim()) { toast.error('Name and email are required'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress.trim())) { toast.error('Please enter a valid email address'); return; }
    if (editingEmail) {
      const { error } = await (supabase as any)
        .from('managed_emails')
        .update({ name: emailName.trim(), email: emailAddress.trim(), label: emailLabel })
        .eq('id', editingEmail.id);
      if (error) { toast.error('Failed to update'); return; }
      toast.success('Email updated');
    } else {
      const { error } = await (supabase as any)
        .from('managed_emails')
        .insert({ name: emailName.trim(), email: emailAddress.trim(), label: emailLabel, display_order: emails.length });
      if (error) { toast.error('Failed to add'); return; }
      toast.success('Email added');
    }
    resetEmailForm();
    setShowAddEmail(false);
    fetchEmails();
  };

  const handleDeleteEmail = async (id: string) => {
    const { error } = await (supabase as any).from('managed_emails').update({ is_active: false }).eq('id', id);
    if (error) { toast.error('Failed to delete'); return; }
    toast.success('Email removed');
    fetchEmails();
  };

  // Reps find people and saved numbers through the search field on Chat.
  // Resources keeps the Phones tab only for the people who maintain the list.
  const TABS: { id: PageTab; label: string; icon: typeof Link2 }[] = [
    { id: 'links', label: 'Links', icon: Link2 },
    ...(isAdmin ? [{ id: 'phone-numbers' as PageTab, label: 'Phones', icon: Phone }] : []),
    { id: 'emails', label: 'Emails', icon: Mail },
    { id: 'calculators', label: 'Calculators', icon: Calculator },
    { id: 'pay', label: 'Pay', icon: DollarSign },
    { id: 'tools', label: 'Tools', icon: Wrench },
  ];


  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-6">
        <PageBackButton to="/app" label="Home" />
        <PageHeader
          title="Resources"
          context="Links, tools & references"
          action={
            isAdmin && (activeTab === 'links' || activeTab === 'phone-numbers' || activeTab === 'emails') ? (
            <div className="flex gap-2">
              {/* Mass Upload */}
              <Dialog open={showMassUpload} onOpenChange={setShowMassUpload}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                    <Upload className="w-3.5 h-3.5" /> Mass Upload
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Mass Upload</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3 pt-2">
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant={massUploadType === 'phones' ? 'default' : 'outline'}
                        onClick={() => setMassUploadType('phones')}
                        className="text-xs"
                      >
                        <Phone className="w-3.5 h-3.5 mr-1" /> Phone Numbers
                      </Button>
                      <Button
                        size="sm"
                        variant={massUploadType === 'links' ? 'default' : 'outline'}
                        onClick={() => setMassUploadType('links')}
                        className="text-xs"
                      >
                        <Link2 className="w-3.5 h-3.5 mr-1" /> Links
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {massUploadType === 'phones'
                        ? 'Paste one per line - phone numbers are auto-detected. Any format works: Name +1 (801) 555-1234, 801-555-1234 Name, etc.'
                        : 'Paste one per line: Title, URL  or  Title ⇥ URL ⇥ Description'}
                    </p>
                    <Textarea
                      placeholder={massUploadType === 'phones'
                        ? "Kirsten Hawx Assistant +1 (801) 458-4775\nJohn Smith 801-555-3322\n8015554455"
                        : "Google Drive, https://drive.google.com\nSlack, https://slack.com, Team Chat"}
                      value={massUploadText}
                      onChange={e => setMassUploadText(e.target.value)}
                      rows={8}
                      className="font-mono text-xs"
                    />
                    <Button onClick={handleMassUpload} className="w-full">
                      Import {massUploadType === 'phones' ? 'Phone Numbers' : 'Links'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Add single item */}
              {activeTab === 'links' && (
                <>
                  {filteredLinks.length > 1 && (
                    <Button
                      size="sm"
                      variant={isReordering ? 'default' : 'outline'}
                      className="gap-1.5 text-xs"
                      onClick={isReordering ? () => { setIsReordering(false); toast.success('Order saved'); } : () => setIsReordering(true)}
                    >
                      {isReordering ? <Check className="w-3.5 h-3.5" /> : <ArrowUpDown className="w-3.5 h-3.5" />}
                      {isReordering ? 'Done' : 'Reorder'}
                    </Button>
                  )}
                  <Dialog open={showAdd} onOpenChange={(o) => { setShowAdd(o); if (!o) resetForm(); }}>
                    <DialogTrigger asChild>
                      <Button size="sm" className="gap-1.5 text-xs">
                        <Plus className="w-3.5 h-3.5" /> Add Link
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle>{editingLink ? 'Edit Link' : 'Add New Link'}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-3 pt-2">
                        <Input placeholder="Link title" value={title} onChange={e => setTitle(e.target.value)} />
                        <Input placeholder="https://..." value={url} onChange={e => setUrl(e.target.value)} />
                        <Textarea placeholder="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} rows={2} />
                        <div className="grid grid-cols-2 gap-3">
                          <Select value={targetRole} onValueChange={setTargetRole}>
                            <SelectTrigger><SelectValue placeholder="Audience" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">Everyone</SelectItem>
                              <SelectItem value="rookie">Rookies Only</SelectItem>
                              <SelectItem value="manager">Managers Only</SelectItem>
                            </SelectContent>
                          </Select>
                          <Select value={icon} onValueChange={setIcon}>
                            <SelectTrigger><SelectValue placeholder="Icon" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="link">Link</SelectItem>
                              <SelectItem value="book">Book</SelectItem>
                              <SelectItem value="users">Users</SelectItem>
                              <SelectItem value="globe">Globe</SelectItem>
                              <SelectItem value="external">External</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Input
                            placeholder="Category (optional)"
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                            list="link-category-suggestions"
                          />
                          <datalist id="link-category-suggestions">
                            {LINK_GROUPS.map(name => <option key={name} value={name} />)}
                          </datalist>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            Leave blank to keep it under Links. Suggestions: {LINK_GROUPS.join(', ')}.
                          </p>
                        </div>

                        <Button onClick={handleSave} className="w-full">{editingLink ? 'Update' : 'Add Link'}</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </>
              )}
              {activeTab === 'phone-numbers' && (
                <Dialog open={showAddPhone} onOpenChange={(o) => { setShowAddPhone(o); if (!o) resetPhoneForm(); }}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-1.5 text-xs">
                      <Plus className="w-3.5 h-3.5" /> Add Phone
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>{editingPhone ? 'Edit Phone' : 'Add Phone Number'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 pt-2">
                      <Input placeholder="Name" value={phoneName} onChange={e => setPhoneName(e.target.value)} />
                      <div>
                        <Input placeholder="Phone number (e.g. 801-555-1234)" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} />
                        <p className="text-[10px] text-muted-foreground mt-1">Accepts: 8015551234, (801) 555-1234, 801-555-1234, +1 801 555 1234</p>
                      </div>
                      <Input placeholder="Label (e.g. Manager, Office)" value={phoneLabel} onChange={e => setPhoneLabel(e.target.value)} />
                      <Button onClick={handleSavePhone} className="w-full">{editingPhone ? 'Update' : 'Add Phone'}</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
              {activeTab === 'emails' && (
                <Dialog open={showAddEmail} onOpenChange={(o) => { setShowAddEmail(o); if (!o) resetEmailForm(); }}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="gap-1.5 text-xs">
                      <Plus className="w-3.5 h-3.5" /> Add Email
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>{editingEmail ? 'Edit Email' : 'Add Email'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 pt-2">
                      <Input placeholder="Name" value={emailName} onChange={e => setEmailName(e.target.value)} />
                      <Input placeholder="email@example.com" type="email" value={emailAddress} onChange={e => setEmailAddress(e.target.value)} />
                      <Input placeholder="Label (e.g. HR, Office, Support)" value={emailLabel} onChange={e => setEmailLabel(e.target.value)} />
                      <Button onClick={handleSaveEmail} className="w-full">{editingEmail ? 'Update' : 'Add Email'}</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
            ) : undefined
          }
          className="mb-5"
        />

        {/* Tab toggle */}
        <div className="p-1 bg-muted/50 rounded-xl mb-5 border border-border/30 overflow-x-auto scrollbar-hide">
          <div className="flex min-w-max">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setIsReordering(false); }}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all duration-200 whitespace-nowrap",
                    activeTab === tab.id
                      ? "bg-card text-foreground shadow-md border border-border/50"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5", activeTab === tab.id && "text-primary")} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Links Tab */}
        {activeTab === 'links' && (
          <>
            <PersonalLinksSection />
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="h-28 rounded-xl bg-muted/20 animate-pulse" />
                ))}
              </div>
            ) : filteredLinks.length === 0 ? (
              <Card className="p-8 text-center">
                <Link2 className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No links added yet</p>
                {isAdmin && <p className="text-xs text-muted-foreground/60 mt-1">Click "Add Link" to get started</p>}
              </Card>
            ) : (
              <div className="space-y-6">
                {linkGroups.map(group => (
                  <div key={group.name}>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70 mb-2">
                      {group.name}
                    </p>
                    {isAdmin && isReordering ? (
                      <Suspense fallback={<TabFallback />}>
                        <SortableLinkGroup
                          items={group.items}
                          isAdmin={isAdmin}
                          onEdit={openEdit}
                          onDelete={handleDelete}
                          onDragEnd={(e) => handleGroupDragEnd(group.items, e)}
                        />
                      </Suspense>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {group.items.map(link => (
                          <StaticLinkCard
                            key={link.id}
                            link={link}
                            isAdmin={isAdmin}
                            onEdit={openEdit}
                            onDelete={handleDelete}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

          </>
        )}

        {/* Phone Numbers Tab */}
        {activeTab === 'phone-numbers' && (
          <>
            {phonesLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => <div key={i} className="h-14 rounded-lg bg-muted/20 animate-pulse" />)}
              </div>
            ) : phones.length === 0 ? (
              <Card className="p-8 text-center">
                <Phone className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No phone numbers added yet</p>
                {isAdmin && <p className="text-xs text-muted-foreground/60 mt-1">Click "Add Phone" or "Mass Upload" to get started</p>}
              </Card>
            ) : (
              <div className="space-y-2">
                {phones.map(p => (
                  <div key={p.id} className="flex items-center justify-between px-4 py-3 rounded-lg bg-card border border-border/50 group hover:border-primary/20 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Phone className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                        <div className="flex items-center gap-2">
                          <a href={`tel:${p.phone}`} className="text-xs text-primary hover:underline">{p.phone}</a>
                          {p.label !== 'General' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">{p.label}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => {
                            setEditingPhone(p);
                            setPhoneName(p.name);
                            setPhoneNumber(p.phone);
                            setPhoneLabel(p.label);
                            setShowAddPhone(true);
                          }}
                        >
                          <Edit2 className="w-3 h-3" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() => handleDeletePhone(p.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Emails Tab */}
        {activeTab === 'emails' && (
          <>
            {emailsLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => <div key={i} className="h-14 rounded-lg bg-muted/20 animate-pulse" />)}
              </div>
            ) : emails.length === 0 ? (
              <Card className="p-8 text-center">
                <Mail className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No emails added yet</p>
                {isAdmin && <p className="text-xs text-muted-foreground/60 mt-1">Click "Add Email" to get started</p>}
              </Card>
            ) : (
              <div className="space-y-2">
                {emails.map(em => (
                  <div key={em.id} className="flex items-center justify-between px-4 py-3 rounded-lg bg-card border border-border/50 group hover:border-primary/20 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Mail className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{em.name}</p>
                        <div className="flex items-center gap-2">
                          <a href={`mailto:${em.email}`} className="text-xs text-primary hover:underline">{em.email}</a>
                          {em.label !== 'General' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">{em.label}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => {
                            setEditingEmail(em);
                            setEmailName(em.name);
                            setEmailAddress(em.email);
                            setEmailLabel(em.label);
                            setShowAddEmail(true);
                          }}
                        >
                          <Edit2 className="w-3 h-3" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() => handleDeleteEmail(em.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Calculators Tab */}
        {activeTab === 'calculators' && (
          <div>
            {/* Rookie / Veteran Toggle */}
            <div className="flex justify-center mb-6">
              <div className="relative flex w-full max-w-xs h-12 rounded-xl overflow-hidden border-2 border-border/50 bg-muted/30">
                <button
                  onClick={() => setCalcTab('rookie')}
                  className={cn(
                    "flex-1 flex items-center justify-center text-sm font-bold tracking-wide transition-all duration-300 relative z-10",
                    calcTab === 'rookie'
                      ? "text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {calcTab === 'rookie' && (
                    <div className="absolute inset-0 bg-green-500 -z-10" />
                  )}
                  Rookie
                </button>
                <div className="w-px bg-border/50" />
                <button
                  onClick={() => setCalcTab('veteran')}
                  className={cn(
                    "flex-1 flex items-center justify-center text-sm font-bold tracking-wide transition-all duration-300 relative z-10",
                    calcTab === 'veteran'
                      ? "text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {calcTab === 'veteran' && (
                    <div className="absolute inset-0 bg-primary -z-10" />
                  )}
                  Veteran
                </button>
              </div>
            </div>
            <Suspense fallback={<TabFallback />}>
              {calcTab === 'rookie' ? <EarningsCalculator /> : <VetCalculator />}
            </Suspense>
          </div>
        )}

        {/* Pay Tab */}
        {activeTab === 'pay' && (
          <Suspense fallback={<TabFallback />}>
            <MyNextYearPay />
          </Suspense>
        )}

        {/* Tools Tab */}
        {activeTab === 'tools' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                title: 'Rep Logistics',
                description: 'Housing, travel and onboarding coordination for reps.',
                path: '/app/logistics',
                icon: ClipboardList,
              },
              {
                title: 'Estimate My Earnings',
                description: 'Project your season income from accounts and pay scale.',
                path: '/app/estimate-earnings',
                icon: TrendingUp,
              },
            ].map((tool) => (
              <button
                key={tool.path}
                onClick={() => navigate(tool.path)}
                className="group flex min-h-[88px] w-full items-start gap-3 rounded-xl border border-white/[0.06] bg-card/60 p-4 text-left backdrop-blur-sm transition-colors hover:border-primary/30"
              >
                <span className="rounded-xl bg-primary/15 p-2.5 text-primary">
                  <tool.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold text-foreground">{tool.title}</span>
                  <span className="mt-0.5 block text-[12px] text-muted-foreground">{tool.description}</span>
                </span>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
            <Suspense fallback={null}>
              <FiberPayScaleTile />
            </Suspense>
          </div>
        )}

      </div>
    </AppLayout>
  );
}

