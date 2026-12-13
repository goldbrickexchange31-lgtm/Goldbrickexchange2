import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { 
  Users, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Settings, 
  Plus, 
  Trash2, 
  Check, 
  X,
  CreditCard,
  BarChart2,
  DollarSign,
  QrCode,
  LayoutDashboard,
  Eye,
  Edit2,
  Search,
  MessageSquare,
  ShieldAlert,
  Wallet,
  Globe,
  Menu,
  ChevronRight,
  TrendingUp,
  Activity,
  History,
  Share2,
  ExternalLink,
  LogOut,
  Bell,
  Send,
  ShieldCheck,
  Mail,
  KeyRound,
  Server,
  RefreshCw,
  Cpu,
  Bot,
  Loader2,
  AlertTriangle,
  CheckCheck,
  Zap,
  Clock,
  SlidersHorizontal
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { db, auth } from '../lib/firebase';
import { requestNotificationPermission, onForegroundMessage } from '../lib/notifications';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  updateDoc, 
  increment,
  deleteDoc,
  setDoc,
  addDoc,
  serverTimestamp,
  where,
  getDocs,
  writeBatch,
  limit
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { toast } from 'sonner';
import { format, isToday } from 'date-fns';
import { Link, useNavigate } from 'react-router-dom';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import AdminLiveVisitors, { VisitorRecord } from '../components/AdminLiveVisitors';
import ProofLightboxModal from '../components/ProofLightboxModal';
import { GoldbrickLoadingScreen } from '../components/GoldbrickLoadingScreen';
import {
  ChatAutoReplyConfig,
  DEFAULT_CHAT_AUTO_REPLY,
  QUICK_REPLY_PRESETS,
  formatLastActive,
  isUserEligibleForAutoReply,
  toDateSafe,
} from '../lib/chatSupport';

type Section = 'overview' | 'users' | 'activations' | 'investment' | 'deposit' | 'withdrawal' | 'visitors' | 'chat' | 'settings' | 'wallets';

export default function AdminDashboard() {
  const { userData } = useAuth();
  const [activeSection, setActiveSection] = useState<Section>('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();
  
  const [users, setUsers] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const initialVisitorAlertsLoadedRef = useRef(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [activationRequests, setActivationRequests] = useState<any[]>([]);
  const [activationConfig, setActivationConfig] = useState<any>({
    amount: 50,
    currency: '$',
    isRequired: true
  });
  const [activationFilter, setActivationFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [activationSearchTerm, setActivationSearchTerm] = useState('');
  const [selectedActivationProof, setSelectedActivationProof] = useState<any>(null);
  const [approvingActivation, setApprovingActivation] = useState<any>(null);
  const [rejectingActivation, setRejectingActivation] = useState<any>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [deactivatingUser, setDeactivatingUser] = useState<any>(null);
  const [deletingUser, setDeletingUser] = useState<any>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [activeInvestments, setActiveInvestments] = useState<any[]>([]);
  const [editingFinancialUser, setEditingFinancialUser] = useState<any>(null);
  const [financialModes, setFinancialModes] = useState<{
    balance: 'set' | 'adjust';
    totalEarnings: 'set' | 'adjust';
    totalInvested: 'set' | 'adjust';
  }>({
    balance: 'set',
    totalEarnings: 'set',
    totalInvested: 'set',
  });
  const [financialInputs, setFinancialInputs] = useState<{
    balance: string;
    totalEarnings: string;
    totalInvested: string;
  }>({
    balance: '',
    totalEarnings: '',
    totalInvested: '',
  });
  const [financialError, setFinancialError] = useState<string | null>(null);
  const [isSavingFinancials, setIsSavingFinancials] = useState(false);
  const [isSavingActivationConfig, setIsSavingActivationConfig] = useState(false);
  const [plans, setPlans] = useState<any[]>([]);
  const [wallets, setWallets] = useState<any[]>([]);
  const [config, setConfig] = useState<any>({
    minWithdrawal: 100,
    maxWithdrawal: 50000,
    referralBonus: 200,
    withdrawalFee: 10,
    withdrawalFeeType: 'percentage',
    whatsappLink: '',
    supportEmail: '',
    contactLink: '',
    depositInstruction: 'Send funds to the wallet below and upload a clear screenshot of your transaction receipt.',
  });

  const [smtpConfig, setSmtpConfig] = useState<any>({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    user: 'goldbrickexchange31@gmail.com',
    pass: '',
    fromName: 'GoldBrick Security',
    fromEmail: 'goldbrickexchange31@gmail.com',
  });
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('benjamingeorge230@gmail.com');

  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [receiptAmountInput, setReceiptAmountInput] = useState('');
  const [depositApproveTx, setDepositApproveTx] = useState<any>(null);
  const [depositAmountInput, setDepositAmountInput] = useState('');
  const [isApprovingDeposit, setIsApprovingDeposit] = useState(false);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<any>(null);
  const [walletForm, setWalletForm] = useState({
    currency: '',
    network: '',
    address: '',
    qrCodeUrl: ''
  });

  useEffect(() => {
    if (selectedTx) {
      setReceiptAmountInput(selectedTx.amount && Number(selectedTx.amount) > 0 ? String(selectedTx.amount) : '');
    } else {
      setReceiptAmountInput('');
    }
  }, [selectedTx]);

  useEffect(() => {
    if (editingWallet) {
      setWalletForm({
        currency: editingWallet.currency || '',
        network: editingWallet.network || '',
        address: editingWallet.address || '',
        qrCodeUrl: editingWallet.qrCodeUrl || ''
      });
    } else {
      setWalletForm({
        currency: '',
        network: '',
        address: '',
        qrCodeUrl: ''
      });
    }
  }, [editingWallet, isWalletModalOpen]);

  useEffect(() => {
    const unsubUsers = onSnapshot(query(collection(db, 'users'), orderBy('createdAt', 'desc')), (snap) => {
      setUsers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (e) => console.warn('Users snapshot notice:', e.message || e));

    const unsubTx = onSnapshot(query(collection(db, 'transactions'), orderBy('createdAt', 'desc')), (snap) => {
      setTransactions(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (e) => console.warn('Transactions snapshot notice:', e.message || e));

    const unsubActiveInv = onSnapshot(
      query(collection(db, 'investments'), where('status', '==', 'active')),
      (snap) => {
        setActiveInvestments(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      },
      (e) => console.warn('Active investments snapshot notice:', e.message || e)
    );

    const unsubPlans = onSnapshot(collection(db, 'plans'), (snap) => {
      const sortedPlans = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any))
        .sort((a, b) => (a.minDeposit || 0) - (b.minDeposit || 0));
      setPlans(sortedPlans);
    }, (e) => console.warn('Plans snapshot notice:', e.message || e));

    const unsubWallets = onSnapshot(collection(db, 'wallets'), (snap) => {
      setWallets(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (e) => console.warn('Wallets snapshot notice:', e.message || e));

    const unsubConfig = onSnapshot(doc(db, 'config', 'general'), (snap) => {
      if (snap.exists()) setConfig(prev => ({ ...prev, ...snap.data() }));
    }, (e) => console.warn('Config snapshot notice:', e.message || e));

    const unsubSmtp = onSnapshot(doc(db, 'settings', 'smtp'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setSmtpConfig((prev: any) => ({
          ...prev,
          host: data.host || prev.host,
          port: data.port || prev.port,
          secure: data.secure !== undefined ? data.secure : prev.secure,
          user: data.user || prev.user,
          pass: data.pass || prev.pass,
          fromName: data.fromName || prev.fromName,
          fromEmail: data.fromEmail || prev.fromEmail,
        }));
      }
    }, (e) => console.warn('SMTP snapshot notice:', e.message || e));

    // Also fetch initial SMTP configuration status from server API
    fetch('/api/email/status')
      .then(res => res.json())
      .then(data => {
        if (data && data.configured) {
          setSmtpConfig((prev: any) => ({
            ...prev,
            host: data.host || prev.host,
            port: data.port || prev.port,
            secure: data.secure !== undefined ? data.secure : prev.secure,
            user: data.user || prev.user,
            fromName: data.fromName || prev.fromName,
            fromEmail: data.fromEmail || prev.fromEmail,
          }));
        }
      })
      .catch(() => {});

    // Live Visitors listener
    const unsubVisitors = onSnapshot(
      query(collection(db, 'visitors'), orderBy('lastSeen', 'desc')),
      (snap) => {
        setVisitors(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as VisitorRecord)));
      },
      (e) => console.warn('Visitors snapshot notice:', e.message || e)
    );

    // Real-Time Visitor Notification Alerts (Fires when new visitors arrive)
    const unsubVisitorNotifs = onSnapshot(
      query(collection(db, 'visitor_notifications'), orderBy('createdAt', 'desc')),
      (snap) => {
        if (!initialVisitorAlertsLoadedRef.current) {
          initialVisitorAlertsLoadedRef.current = true;
          return;
        }

        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const notif: any = change.doc.data();
            toast.custom((t) => (
              <div className="bg-card border-2 border-green-500/60 shadow-2xl rounded-2xl p-4 text-white flex flex-col gap-2 max-w-sm w-full animate-in fade-in slide-in-from-top-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider text-green-400">
                      {notif.isReturning ? 'Returning Visitor' : 'New Website Visitor'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-white/40">Just now</span>
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-black italic text-white flex items-center gap-1.5">
                    <span className="text-base">{notif.flagEmoji || '🌐'}</span>
                    {notif.country || 'Global Visitor'} {notif.city && notif.city !== 'Location unavailable' ? `— ${notif.city}` : ''}
                  </p>
                  <p className="text-xs font-mono text-white/60">
                    IP: {notif.ipAddress} • {notif.device || 'Desktop'} • {notif.browser || 'Browser'}
                  </p>
                  <p className="text-xs text-primary font-mono font-bold">
                    Page: {notif.currentPage || '/'}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/5">
                  <button
                    onClick={() => {
                      toast.dismiss(t);
                      setActiveSection('visitors');
                    }}
                    className="text-[10px] font-black uppercase tracking-wider bg-primary text-primary-foreground px-3 py-1.5 rounded-lg hover:bg-primary/90 transition-colors"
                  >
                    View Live Visitors
                  </button>
                </div>
              </div>
            ), { duration: 8000 });
          }
        });
      },
      (e) => console.warn('Visitor alerts snapshot notice:', e.message || e)
    );

    // Notification Setup
    let unsubscribeForeground: () => void = () => {};
    const setupNotifications = async () => {
      try {
        if (auth.currentUser) {
          const token = await requestNotificationPermission(auth.currentUser.uid);
          if (token) {
            console.log('FCM: Admin token active');
          }
          const unsub = await onForegroundMessage();
          unsubscribeForeground = unsub;
        }
      } catch (e) {
        console.warn("FCM: Notification setup note:", (e as any)?.message || e);
      }
    };
    setupNotifications();

    // Account Activation Requests listener
    const unsubActivationReqs = onSnapshot(
      query(collection(db, 'activationRequests'), orderBy('submittedAt', 'desc')),
      (snap) => {
        setActivationRequests(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      },
      (e) => console.warn('Activation requests snapshot notice:', e.message || e)
    );

    // Account Activation Config listener
    const unsubActivationConfig = onSnapshot(
      doc(db, 'settings', 'accountActivation'),
      (snap) => {
        if (snap.exists()) {
          setActivationConfig((prev: any) => ({ ...prev, ...snap.data() }));
        }
      },
      (e) => console.warn('Activation settings snapshot notice:', e.message || e)
    );

    setLoading(false);
    return () => {
      unsubUsers();
      unsubTx();
      unsubActiveInv();
      unsubPlans();
      unsubWallets();
      unsubConfig();
      unsubSmtp();
      unsubVisitors();
      unsubVisitorNotifs();
      unsubActivationReqs();
      unsubActivationConfig();
      if (unsubscribeForeground) unsubscribeForeground();
    };
  }, []);

  const handleSaveActivationConfig = async (override?: any) => {
    const target = override || activationConfig;
    setIsSavingActivationConfig(true);
    try {
      const amountVal = parseFloat(String(target.amount)) || 50;
      const currencyVal = target.currency?.trim() || '$';
      await setDoc(doc(db, 'settings', 'accountActivation'), {
        amount: amountVal,
        currency: currencyVal,
        isRequired: target.isRequired !== undefined ? Boolean(target.isRequired) : true,
        updatedAt: serverTimestamp(),
        updatedBy: auth.currentUser?.email || 'admin'
      }, { merge: true });
      toast.success(`Account Activation Settings updated: ${currencyVal}${amountVal.toLocaleString()}`);
    } catch (e: any) {
      toast.error('Failed to update activation settings');
    } finally {
      setIsSavingActivationConfig(false);
    }
  };

  const handleConfirmApproveActivation = async () => {
    if (!approvingActivation) return;
    const req = approvingActivation;
    try {
      // 1. Mark activation request as APPROVED
      await updateDoc(doc(db, 'activationRequests', req.id), {
        status: 'approved',
        approvedAt: serverTimestamp(),
        approvedBy: auth.currentUser?.email || 'admin'
      });

      // 2. Set user's account status to ACTIVE
      await updateDoc(doc(db, 'users', req.userId), {
        accountStatus: 'active',
        updatedAt: serverTimestamp()
      });

      // 3. Sync corresponding transaction if present
      try {
        const qTx = query(
          collection(db, 'transactions'),
          where('userId', '==', req.userId),
          where('description', '==', 'Account Activation Fee'),
          limit(1)
        );
        const snapTx = await getDocs(qTx);
        if (!snapTx.empty) {
          await updateDoc(doc(db, 'transactions', snapTx.docs[0].id), {
            status: 'approved',
            updatedAt: serverTimestamp()
          });
        }
      } catch (tErr) {
        console.warn('Transaction sync note on activation:', tErr);
      }

      toast.success(`Account activated successfully for ${req.userName || req.userEmail}!`);
    } catch (e: any) {
      toast.error('Could not approve activation. Please verify permissions.');
    } finally {
      setApprovingActivation(null);
    }
  };

  const handleConfirmRejectActivation = async () => {
    if (!rejectingActivation) return;
    const req = rejectingActivation;
    try {
      const note = rejectionReasonInput.trim() || 'Your activation payment could not be verified. Please review the payment details and submit valid proof.';
      // 1. Mark activation request as REJECTED
      await updateDoc(doc(db, 'activationRequests', req.id), {
        status: 'rejected',
        rejectionReason: note,
        reviewedAt: serverTimestamp(),
        reviewedBy: auth.currentUser?.email || 'admin'
      });

      // 2. Ensure user account status remains INACTIVE
      await updateDoc(doc(db, 'users', req.userId), {
        accountStatus: 'inactive',
        updatedAt: serverTimestamp()
      });

      toast.info(`Activation request rejected.`);
    } catch (e: any) {
      toast.error('Could not reject activation request.');
    } finally {
      setRejectingActivation(null);
      setRejectionReasonInput('');
    }
  };

  const handleDirectActivateUser = async (user: any) => {
    try {
      await updateDoc(doc(db, 'users', user.id), {
        accountStatus: 'active',
        updatedAt: serverTimestamp()
      });
      toast.success(`Account activated for ${user.displayName || user.email}!`);
    } catch (e: any) {
      toast.error('Failed to activate account.');
    }
  };

  const handleConfirmDeactivateUser = async () => {
    if (!deactivatingUser) return;
    try {
      await updateDoc(doc(db, 'users', deactivatingUser.id), {
        accountStatus: 'inactive',
        updatedAt: serverTimestamp()
      });
      toast.info(`Account deactivated for ${deactivatingUser.displayName || deactivatingUser.email}. All data preserved.`);
    } catch (e: any) {
      toast.error('Failed to deactivate account.');
    } finally {
      setDeactivatingUser(null);
    }
  };

  const fetchActiveVisitors = async () => {
    try {
      const res = await fetch('/api/visitors/active');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.visitors) && data.visitors.length > 0) {
          setVisitors(prev => {
            const map = new Map<string, VisitorRecord>();
            // Keep existing Firestore data as primary source of truth
            prev.forEach(v => map.set(v.id || v.visitorId, v));
            // Layer in fresh server API visitor telemetry
            data.visitors.forEach((v: VisitorRecord) => {
              const key = v.id || v.visitorId;
              const existing = map.get(key);
              map.set(key, existing ? { ...existing, ...v } : v);
            });
            return Array.from(map.values());
          });
          toast.success(`Refreshed ${data.visitors.length} active visitor telemetry record(s)`);
        } else {
          toast.info('Telemetry active: waiting for visitor traffic');
        }
      }
    } catch (e) {
      console.warn('Could not sync active visitors via API:', e);
    }
  };

  useEffect(() => {
    if (activeSection === 'visitors') {
      fetchActiveVisitors();
    }
  }, [activeSection]);

  const openDepositApprovalModal = (tx: any) => {
    setDepositApproveTx(tx);
    setDepositAmountInput(tx.amount && Number(tx.amount) > 0 ? String(tx.amount) : '');
  };

  const handleApproveTransaction = async (tx: any, customAmount?: number) => {
    try {
      const txRef = doc(db, 'transactions', tx.id);
      const userRef = doc(db, 'users', tx.userId);

      if (tx.type === 'deposit') {
        const finalAmount = customAmount !== undefined ? customAmount : Number(tx.amount);
        if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
          toast.error('Please enter a valid USD deposit amount greater than 0.');
          return;
        }

        setIsApprovingDeposit(true);
        await updateDoc(userRef, {
          balance: increment(finalAmount)
        });
        await updateDoc(txRef, {
          amount: finalAmount,
          amountPendingAdmin: false,
          status: 'approved',
          approvedAt: serverTimestamp(),
          approvedBy: auth.currentUser?.email || 'admin',
          updatedAt: serverTimestamp()
        });
        toast.success(`Deposit Approved! $${finalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} credited to ${tx.userName || 'user'}.`);
        setDepositApproveTx(null);
        setDepositAmountInput('');
        setIsReceiptOpen(false);
        return;
      } else {
        toast.success(`Withdrawal marked as approved.`);
      }

      await updateDoc(txRef, { 
        status: 'approved',
        updatedAt: serverTimestamp() 
      });
      
      setIsReceiptOpen(false);
    } catch (e: any) {
      toast.error('Could not approve. Please check permissions.');
    } finally {
      setIsApprovingDeposit(false);
    }
  };

  const handleRejectTransaction = async (tx: any) => {
    try {
      const txRef = doc(db, 'transactions', tx.id);
      if (tx.type === 'withdrawal') {
        const userRef = doc(db, 'users', tx.userId);
        await updateDoc(userRef, { balance: increment(tx.amount) });
      }
      await updateDoc(txRef, { 
        status: 'rejected',
        updatedAt: serverTimestamp()
      });
      toast.info('Transaction rejected.');
      setIsReceiptOpen(false);
    } catch (e: any) {
      toast.error('Could not reject.');
    }
  };

  const handleTestNotification = async () => {
    if (!auth.currentUser) return;
    const toastId = toast.loading('Dispatching GOLDBRICK signal...');
    try {
      const response = await fetch('/api/test-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: auth.currentUser.uid,
          title: 'GOLDBRICK MASTER ALERT',
          body: 'System operational. Handshake successful. 🎖️'
        })
      });
      
      const data = await response.json();
      if (response.ok && data.success && data.successCount > 0) {
        toast.success(`Success! Signal confirmed on ${data.successCount} devices.`, { id: toastId });
      } else {
        const errorMsg = data.error || (data.errorMessages && data.errorMessages[0]) || 'Signal failed. Ensure alerts are enabled.';
        toast.error(`System Error: ${errorMsg}`, { id: toastId });
      }
    } catch (e) {
      toast.error('Connection timeout.', { id: toastId });
    }
  };

  const handleUpdateConfig = async () => {
    try {
      await setDoc(doc(db, 'config', 'general'), {
        ...config,
        updatedAt: serverTimestamp()
      });
      toast.success('Settings updated');
    } catch (e: any) {
      toast.error('Failed to update settings');
    }
  };

  const handleSaveSmtp = async () => {
    setSmtpSaving(true);
    try {
      // 1. Client-side Firestore write (authenticated admin)
      try {
        await setDoc(doc(db, 'settings', 'smtp'), {
          host: smtpConfig.host?.trim() || 'smtp.gmail.com',
          port: parseInt(String(smtpConfig.port || 587), 10),
          secure: Boolean(smtpConfig.secure),
          user: smtpConfig.user?.trim() || '',
          pass: smtpConfig.pass?.trim() || '',
          fromName: smtpConfig.fromName?.trim() || 'GoldBrick Security',
          fromEmail: smtpConfig.fromEmail?.trim() || smtpConfig.user?.trim() || '',
          updatedAt: serverTimestamp(),
        }, { merge: true });
      } catch (clientErr: any) {
        console.warn('Client Firestore save note for SMTP:', clientErr?.message || clientErr);
      }

      // 2. Server-side API write (persists to backend mail service)
      const res = await fetch('/api/email/save-smtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(smtpConfig),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save SMTP configuration');
      toast.success('SMTP Settings saved! Outgoing password resets and notifications will route via this mail gateway.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save SMTP configuration');
    } finally {
      setSmtpSaving(false);
    }
  };

  const handleTestSmtp = async () => {
    if (!testEmailAddress) {
      toast.error('Please enter a target recipient email address for testing');
      return;
    }
    setSmtpTesting(true);
    const toastId = toast.loading(`Sending test email to ${testEmailAddress}...`);
    try {
      const res = await fetch('/api/email/test-smtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEmail: testEmailAddress,
          customConfig: smtpConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'SMTP delivery check failed');
      toast.success(`Success! Test email delivered to ${testEmailAddress}. Check your inbox!`, { id: toastId });
    } catch (err: any) {
      toast.error(`SMTP Error: ${err.message}`, { id: toastId });
    } finally {
      setSmtpTesting(false);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const duration = parseInt(formData.get('duration') as string);
    const unit = formData.get('durationUnit') as string;
    
    const planData: any = {
      name: formData.get('name') as string,
      minDeposit: parseFloat(formData.get('minDeposit') as string),
      maxDeposit: parseFloat(formData.get('maxDeposit') as string),
      profitType: formData.get('profitType') as string,
      profitValue: parseFloat(formData.get('profitValue') as string),
    };

    if (unit === 'days') planData.durationDays = duration;
    else if (unit === 'hours') planData.durationHours = duration;

    // compatibility
    if (planData.profitType === 'percentage') {
      planData.dailyROI = planData.profitValue;
    } else {
      planData.dailyROI = 0;
    }

    try {
      if (editingPlan) {
        // Remove old duration fields
        const deleteFields: any = {};
        if (editingPlan.durationDays) deleteFields.durationDays = null;
        if (editingPlan.durationHours) deleteFields.durationHours = null;
        if (editingPlan.durationSeconds) deleteFields.durationSeconds = null;

        await updateDoc(doc(db, 'plans', editingPlan.id), {
          ...deleteFields,
          ...planData,
          updatedAt: serverTimestamp()
        });
        toast.success('Plan updated');
      } else {
        await addDoc(collection(db, 'plans'), {
          ...planData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        toast.success('Plan created');
      }
      setIsPlanModalOpen(false);
      setEditingPlan(null);
    } catch (e: any) {
      toast.error('Error saving plan');
    }
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const walletData = {
      currency: walletForm.currency.toUpperCase(),
      symbol: walletForm.currency.toUpperCase(),
      address: walletForm.address,
      network: walletForm.network,
      qrCodeUrl: walletForm.qrCodeUrl,
      updatedAt: serverTimestamp()
    };

    try {
      if (editingWallet) {
        await updateDoc(doc(db, 'wallets', editingWallet.id), walletData);
        toast.success('Wallet updated');
      } else {
        await addDoc(collection(db, 'wallets'), {
          ...walletData,
          createdAt: serverTimestamp()
        });
        toast.success('Wallet added');
      }
      setIsWalletModalOpen(false);
      setEditingWallet(null);
    } catch (e: any) {
      toast.error('Failed to save wallet');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1024 * 1024) {
      toast.error('File too large. Max 1MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      if (field === 'qrCodeUrl') {
        setWalletForm(prev => ({ ...prev, qrCodeUrl: base64String }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeletePlan = async (id: string) => {
    if (window.confirm('Delete this investment plan?')) {
      try {
        await deleteDoc(doc(db, 'plans', id));
        toast.success('Plan deleted successfully');
      } catch (e: any) {
        console.error("Delete error", e);
        toast.error(`Delete failed: ${e.message || 'Check permissions'}`);
      }
    }
  };

  const handleDeleteWallet = async (id: string) => {
    if (window.confirm('Remove this wallet address?')) {
      try {
        await deleteDoc(doc(db, 'wallets', id));
        toast.success('Wallet removed');
      } catch (e: any) {
        toast.error('Failed to remove wallet');
      }
    }
  };

  const roundUsd = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

  const formatUsd = (n: number) =>
    `$${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const activeUnrealizedByUser = useMemo(() => {
    const map: Record<string, { profit: number; count: number }> = {};
    activeInvestments.forEach((inv) => {
      const uid = inv.userId;
      if (!uid) return;
      if (!map[uid]) map[uid] = { profit: 0, count: 0 };
      map[uid].profit += Number(inv.profit) || 0;
      map[uid].count += 1;
    });
    return map;
  }, [activeInvestments]);

  const getUserFinancialBreakdown = (u: any) => {
    const uid = u?.uid || u?.id;
    const balance = roundUsd(Number(u?.balance) || 0);
    const totalInvested = roundUsd(Number(u?.totalInvested) || 0);
    const totalProfit = roundUsd(Number(u?.totalProfit) || 0);
    const referralEarnings = roundUsd(Number(u?.referralEarnings) || 0);
    const activeInfo = uid ? activeUnrealizedByUser[uid] || { profit: 0, count: 0 } : { profit: 0, count: 0 };
    const unrealizedProfit = roundUsd(activeInfo.profit);
    const totalEarnings = Math.max(0, roundUsd(totalProfit + referralEarnings + unrealizedProfit));
    return {
      balance,
      totalInvested,
      totalProfit,
      referralEarnings,
      unrealizedProfit,
      activePlanCount: activeInfo.count,
      totalEarnings,
    };
  };

  const openFinancialEditor = (u: any) => {
    const breakdown = getUserFinancialBreakdown(u);
    setEditingFinancialUser(u);
    setFinancialModes({
      balance: 'set',
      totalEarnings: 'set',
      totalInvested: 'set',
    });
    setFinancialInputs({
      balance: breakdown.balance.toFixed(2),
      totalEarnings: breakdown.totalEarnings.toFixed(2),
      totalInvested: breakdown.totalInvested.toFixed(2),
    });
    setFinancialError(null);
  };

  const resolveFieldPreview = (
    currentVal: number,
    mode: 'set' | 'adjust',
    rawInput: string
  ): { valid: boolean; value: number } => {
    const trimmed = rawInput.trim();
    if (trimmed === '') {
      return mode === 'adjust' ? { valid: true, value: currentVal } : { valid: false, value: currentVal };
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return { valid: false, value: currentVal };
    }
    const next = mode === 'set' ? roundUsd(parsed) : roundUsd(currentVal + parsed);
    if (next < 0) {
      return { valid: false, value: next };
    }
    return { valid: true, value: next };
  };

  const handleFieldModeSwitch = (
    field: 'balance' | 'totalEarnings' | 'totalInvested',
    nextMode: 'set' | 'adjust',
    currentVal: number
  ) => {
    if (financialModes[field] === nextMode) return;
    setFinancialModes((prev) => ({ ...prev, [field]: nextMode }));
    setFinancialInputs((prev) => ({
      ...prev,
      [field]: nextMode === 'set' ? currentVal.toFixed(2) : '',
    }));
    setFinancialError(null);
  };

  const handleSaveUserFinancials = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingFinancialUser || isSavingFinancials) return;

    const breakdown = getUserFinancialBreakdown(editingFinancialUser);
    const balanceRes = resolveFieldPreview(breakdown.balance, financialModes.balance, financialInputs.balance);
    const earningsRes = resolveFieldPreview(breakdown.totalEarnings, financialModes.totalEarnings, financialInputs.totalEarnings);
    const investedRes = resolveFieldPreview(breakdown.totalInvested, financialModes.totalInvested, financialInputs.totalInvested);

    if (!balanceRes.valid || !earningsRes.valid || !investedRes.valid) {
      setFinancialError('Please enter valid non-negative numbers for Balance, Total Earnings, and Total Invested.');
      return;
    }

    const nextBalance = balanceRes.value;
    const nextTotalEarnings = earningsRes.value;
    const nextTotalInvested = investedRes.value;

    const balanceChanged = Math.abs(nextBalance - breakdown.balance) >= 0.005;
    const earningsChanged = Math.abs(nextTotalEarnings - breakdown.totalEarnings) >= 0.005;
    const investedChanged = Math.abs(nextTotalInvested - breakdown.totalInvested) >= 0.005;

    if (!balanceChanged && !earningsChanged && !investedChanged) {
      toast.info('No financial changes to save.');
      setEditingFinancialUser(null);
      return;
    }

    const updates: Record<string, any> = {
      updatedAt: serverTimestamp(),
    };
    const changedLabels: string[] = [];

    if (balanceChanged) {
      updates.balance = nextBalance;
      changedLabels.push(`Balance ${formatUsd(nextBalance)}`);
    }

    if (investedChanged) {
      updates.totalInvested = nextTotalInvested;
      changedLabels.push(`Total Invested ${formatUsd(nextTotalInvested)}`);
    }

    if (earningsChanged) {
      // Dashboard displays: totalProfit + referralEarnings + activeUnrealizedProfit.
      // Compute totalProfit (and preserve referralEarnings whenever possible) so user Dashboard matches exact target.
      const otherEarnings = roundUsd(breakdown.referralEarnings + breakdown.unrealizedProfit);
      if (nextTotalEarnings >= otherEarnings) {
        updates.totalProfit = roundUsd(nextTotalEarnings - otherEarnings);
      } else if (nextTotalEarnings >= breakdown.unrealizedProfit) {
        updates.totalProfit = 0;
        updates.referralEarnings = roundUsd(nextTotalEarnings - breakdown.unrealizedProfit);
      } else {
        updates.referralEarnings = 0;
        updates.totalProfit = roundUsd(nextTotalEarnings - breakdown.unrealizedProfit);
      }
      changedLabels.push(`Total Earnings ${formatUsd(nextTotalEarnings)}`);
    }

    setIsSavingFinancials(true);
    setFinancialError(null);
    try {
      await updateDoc(doc(db, 'users', editingFinancialUser.id), updates);
      toast.success(`Updated ${editingFinancialUser.displayName || editingFinancialUser.email || 'user'}: ${changedLabels.join(' · ')}`);
      setEditingFinancialUser(null);
    } catch (err: any) {
      console.error('Error updating user financials:', err);
      setFinancialError(err?.message || 'Failed to save financial changes. Please try again.');
      toast.error('Failed to update user financials');
    } finally {
      setIsSavingFinancials(false);
    }
  };

  const handleToggleUserStatus = async (user: any) => {
    const newStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'users', user.id), { status: newStatus });
      toast.success(`User status updated to ${newStatus}`);
    } catch (e: any) {
      toast.error('Error updating status');
    }
  };

  const isProtectedAdminUser = (u: any) => {
    const email = String(u?.email || '').trim().toLowerCase();
    const role = String(u?.role || '').trim().toLowerCase();
    const currentEmail = String(auth.currentUser?.email || '').trim().toLowerCase();
    return (
      email === 'goldbrickexchange31@gmail.com' ||
      (currentEmail && email === currentEmail) ||
      u?.uid === auth.currentUser?.uid ||
      u?.id === auth.currentUser?.uid ||
      role === 'admin' ||
      role === 'super_admin' ||
      role === 'superadmin'
    );
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser) return;
    if (isProtectedAdminUser(deletingUser)) {
      toast.error('Protected admin or super-admin accounts cannot be deleted.');
      setDeletingUser(null);
      return;
    }

    const targetUid = deletingUser.uid || deletingUser.id;
    setIsDeletingUser(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        toast.error('Your admin session is missing. Please log in again.');
        return;
      }

      const idToken = await currentUser.getIdToken(true);
      const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUid)}/delete`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ targetUid }),
      });

      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: rawText?.slice(0, 200) || `Server error (${res.status})` };
      }

      if (!res.ok || !data?.success) {
        toast.error(data?.error || `Failed to delete user account (HTTP ${res.status}).`, {
          duration: 8000,
        });
        return;
      }

      const docsRemoved = data?.cleanup?.firestoreDocsDeleted ?? 0;
      const filesRemoved = data?.cleanup?.filesDeleted ?? 0;
      const warnings: string[] = Array.isArray(data?.cleanup?.warnings) ? data.cleanup.warnings : [];

      if (warnings.length > 0) {
        toast.success(`Account deleted (${deletingUser.email || targetUid}). Auth revoked & deleted, ${docsRemoved} records cleaned. Note: ${warnings[0]}`);
      } else {
        toast.success(`Account permanently deleted (${deletingUser.email || targetUid}). Removed ${docsRemoved} records and ${filesRemoved} uploaded files.`);
      }

      setDeletingUser(null);
    } catch (e: any) {
      console.error('Delete user account error:', e);
      toast.error(e?.message || 'Unable to delete account. Please try again.');
    } finally {
      setIsDeletingUser(false);
    }
  };

  const handleSystemReset = async () => {
    if (!window.confirm('WARNING: This will delete ALL users (except admins), all transactions, all investments, and all chats. This cannot be undone. Are you sure?')) {
      return;
    }
    
    if (!window.confirm('FINAL WARNING: Everything will be wiped. This is intended for site launch reset. Proceed?')) {
      return;
    }

    try {
      setLoading(true);
      const adminEmail = auth.currentUser?.email;
      
      // 1. Wipe collections
      const simpleCollections = ['investments', 'transactions'];
      for (const collName of simpleCollections) {
        const snap = await getDocs(collection(db, collName));
        for (const doc of snap.docs) {
          await deleteDoc(doc.ref);
        }
      }

      // 2. Wipe Chats
      const chatSnap = await getDocs(collection(db, 'chats'));
      for (const chatDoc of chatSnap.docs) {
        const msgSnap = await getDocs(collection(chatDoc.ref, 'messages'));
        for (const m of msgSnap.docs) {
          await deleteDoc(m.ref);
        }
        await deleteDoc(chatDoc.ref);
      }

      // 3. Wipe Users (except admins)
      const userSnap = await getDocs(collection(db, 'users'));
      for (const uDoc of userSnap.docs) {
        const data = uDoc.data();
        const isProtected = data.role === 'admin' || data.email === adminEmail || data.email === 'goldbrickexchange31@gmail.com';
        if (!isProtected) {
          await deleteDoc(uDoc.ref);
        } else {
           // Reset stats
           await updateDoc(uDoc.ref, {
             balance: 0,
             totalInvested: 0,
             totalProfit: 0,
             referralEarnings: 0
           });
        }
      }

      toast.success('System Reset Complete. Platform is now clean.');
      setActiveSection('overview');
    } catch (e: any) {
      console.error(e);
      toast.error(`Reset Failed: ${e.message}. Ensure you have deletion permissions in Firestore rules.`);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(u => 
    u.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.referralCode?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const onlineVisitorsCount = useMemo(() => {
    const now = Date.now();
    return visitors.filter(v => {
      if (!v.isOnline) return false;
      const lastSeenDate = v.lastSeen?.toDate ? v.lastSeen.toDate() : new Date(v.lastSeen || 0);
      return (now - lastSeenDate.getTime()) < 120_000;
    }).length;
  }, [visitors]);

  const pendingActivationsCount = activationRequests.filter(r => r.status === 'pending').length;

  const sidebarItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'visitors', label: 'Live Visitors', icon: Globe, badge: onlineVisitorsCount > 0 ? `${onlineVisitorsCount} live` : undefined },
    { id: 'users', label: 'All Users', icon: Users },
    { id: 'activations', label: 'Activation Requests', icon: ShieldCheck, badge: pendingActivationsCount > 0 ? pendingActivationsCount : undefined },
    { id: 'investment', label: 'Investment Plans', icon: BarChart2 },
    { id: 'wallets', label: 'Wallets Manager', icon: Wallet },
    { id: 'deposit', label: 'Deposits', icon: ArrowDownLeft, badge: transactions.filter(t => t.type === 'deposit' && t.status === 'pending').length },
    { id: 'withdrawal', label: 'Withdrawals', icon: ArrowUpRight, badge: transactions.filter(t => t.type === 'withdrawal' && t.status === 'pending').length },
    { id: 'chat', label: 'Support Chat', icon: MessageSquare },
    { id: 'settings', label: 'Site Settings', icon: Settings },
  ];

  useEffect(() => {
    // Reset scroll when switching section
    const mainContent = document.querySelector('.overflow-y-auto');
    if (mainContent) mainContent.scrollTo(0, 0);
  }, [activeSection]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success('Logged out successfully');
      navigate('/');
    } catch (e) {
      toast.error('Logout failed');
    }
  };

  if (loading) {
    return <GoldbrickLoadingScreen subtitle="AUTHORIZING COMMAND CENTER ACCESS..." />;
  }

  return (
    <div className="min-h-screen bg-background text-white font-sans flex overflow-hidden">
      {/* Sidebar Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Content (Flex Column: Header + Scrollable Nav + Fixed Non-Overlapping Footer) */}
      <aside className={`
        fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-card border-r border-border z-50 flex flex-col h-[100dvh] lg:h-screen transform transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:relative lg:translate-x-0 lg:shrink-0
      `}>
        <div className="p-6 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-black vibrant-text italic tracking-tighter uppercase truncate">
              Admin Panel
            </h2>
            <p className="text-[9px] text-white/40 font-bold uppercase tracking-widest mt-1">Status: Master Mode</p>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden size-9 flex items-center justify-center rounded-xl bg-white/5 border border-border text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3.5 space-y-1.5 no-scrollbar">
          {sidebarItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setActiveSection(item.id as Section); setIsSidebarOpen(false); }}
                className={`
                  w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-left transition-all group cursor-pointer
                  ${isActive ? 'bg-primary text-primary-foreground font-black shadow-lg shadow-primary/20' : 'hover:bg-white/5 text-white/60 hover:text-white'}
                `}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <item.icon className="size-4 shrink-0" />
                  <span className="text-xs uppercase tracking-wider font-bold truncate">{item.label}</span>
                </div>
                {item.badge ? (
                  <span className={`text-[10px] px-2 py-0.5 rounded-md shrink-0 font-black ${isActive ? 'bg-black/25 text-primary-foreground' : 'bg-primary text-primary-foreground'}`}>
                    {item.badge}
                  </span>
                ) : (
                  <ChevronRight className={`size-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ${isActive ? 'hidden' : ''}`} />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 p-4 border-t border-border bg-card space-y-1.5">
          <Link to="/dashboard" className="block w-full" onClick={() => setIsSidebarOpen(false)}>
            <Button
              type="button"
              variant="ghost"
              className="w-full h-11 px-4 text-white/60 hover:text-primary hover:bg-white/5 uppercase text-[11px] font-black tracking-wider justify-start gap-3 rounded-xl cursor-pointer"
            >
              <LayoutDashboard className="size-4 shrink-0" />
              <span>Dashboard</span>
            </Button>
          </Link>
          <Button
            type="button"
            onClick={handleLogout}
            variant="ghost"
            className="w-full h-11 px-4 text-white/60 hover:text-red-400 hover:bg-red-500/10 uppercase text-[11px] font-black tracking-wider justify-start gap-3 rounded-xl cursor-pointer"
          >
            <LogOut className="size-4 shrink-0" />
            <span>Logout</span>
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col h-[100dvh] overflow-hidden">
        <header className="h-16 sm:h-20 border-b border-border bg-card flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button 
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden size-10 flex items-center justify-center rounded-xl bg-white/5 border border-border text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-base sm:text-xl font-black italic vibrant-text uppercase tracking-tighter truncate">
              {sidebarItems.find(i => i.id === activeSection)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
             <div className="flex items-center gap-2 bg-white/5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border border-border">
                <div className="size-2 rounded-full bg-green-500 animate-pulse shrink-0" />
                <span className="text-[9px] sm:text-[10px] font-bold text-white/60 uppercase tracking-widest whitespace-nowrap">
                  <span className="sm:hidden">Active</span>
                  <span className="hidden sm:inline">System Active</span>
                </span>
             </div>
          </div>
        </header>

        <div
          className={
            activeSection === 'chat'
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden p-0 sm:p-6 lg:p-8'
              : 'flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 no-scrollbar'
          }
        >
          {/* Overview */}
          {activeSection === 'overview' && (
            <div className="space-y-10">
               <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                 {[
                   { label: 'Total Users', val: users.length, icon: Users, color: 'text-primary', bgColor: 'bg-primary/5' },
                   { label: 'Pending Deposits', val: transactions.filter(t => t.type === 'deposit' && t.status === 'pending').length, icon: ArrowDownLeft, color: 'text-primary', bgColor: 'bg-primary/10' },
                   { label: 'Pending Payouts', val: transactions.filter(t => t.type === 'withdrawal' && t.status === 'pending').length, icon: ArrowUpRight, color: 'text-orange-600', bgColor: 'bg-orange-500/10' },
                   { label: 'Profit Today', val: '$0.00', icon: BarChart2, color: 'text-green-600', bgColor: 'bg-green-500/10' }
                 ].map((stat, i) => (
                    <Card key={i} className="bg-card border-border rounded-3xl group transition-all hover:border-primary/20 shadow-sm border">
                       <CardContent className="p-8 flex items-center justify-between">
                          <div className="space-y-1">
                             <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">{stat.label}</p>
                             <h3 className="text-3xl font-black italic text-white tracking-tighter">{stat.val}</h3>
                          </div>
                          <div className={`p-4 rounded-2xl ${stat.bgColor} border border-transparent ${stat.color} group-hover:scale-110 transition-transform`}>
                             <stat.icon className="size-6" />
                          </div>
                       </CardContent>
                    </Card>
                 ))}
               </div>

               <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <Card className="lg:col-span-2 bg-card border-border rounded-3xl overflow-hidden shadow-md">
                     <CardHeader className="bg-white/5 p-6 border-b border-border flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-base font-black italic uppercase tracking-tighter text-white">Recent Activities</CardTitle>
                          <CardDescription className="text-[10px] uppercase font-bold text-white/40 font-mono">Latest network updates</CardDescription>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => setActiveSection('deposit')} className="text-xs text-primary font-black uppercase tracking-widest hover:bg-primary/10">Manage All</Button>
                     </CardHeader>
                     <CardContent className="p-0">
                        <div className="divide-y divide-border">
                           {transactions.slice(0, 10).map(tx => (
                             <div key={tx.id} className="p-6 flex items-center justify-between hover:bg-white/5 transition-all cursor-pointer" onClick={() => { setSelectedTx(tx); setIsReceiptOpen(true); }}>
                                <div className="flex items-center gap-4">
                                   <div className={`size-10 rounded-xl flex items-center justify-center ${tx.type === 'deposit' ? 'bg-primary/5 text-primary' : 'bg-orange-500/10 text-orange-600'}`}>
                                      {tx.type === 'deposit' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                                   </div>
                                   <div>
                                      <p className="font-bold text-white uppercase italic tracking-tighter text-sm">{tx.userName}</p>
                                      <p className="text-[10px] text-white/40 font-mono italic">{format(tx.createdAt?.toDate() || new Date(), 'MMM dd, HH:mm')}</p>
                                   </div>
                                </div>
                                <div className="text-right">
                                   {tx.type === 'deposit' && tx.status === 'pending' && (!tx.amount || Number(tx.amount) <= 0 || tx.amountPendingAdmin) ? (
                                     <p className="font-bold text-xs uppercase tracking-wider text-amber-400">Set Amount</p>
                                   ) : (
                                     <p className={`font-black italic text-lg ${tx.type === 'deposit' ? 'text-primary' : 'text-orange-600'}`}>${tx.amount?.toLocaleString()}</p>
                                   )}
                                   <Badge className={`text-[8px] font-black rounded-md border-none ${tx.status === 'pending' ? 'bg-primary text-primary-foreground' : tx.status === 'approved' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                      {tx.status}
                                   </Badge>
                                </div>
                             </div>
                           ))}
                           {transactions.length === 0 && <div className="p-20 text-center text-slate-300 italic uppercase font-black text-xs">No records found</div>}
                        </div>
                     </CardContent>
                  </Card>

                  <Card className="bg-card border-border rounded-3xl overflow-hidden p-8 flex flex-col items-center justify-center text-center space-y-6 shadow-md">
                     <div className="size-24 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center">
                        <Activity size={40} className="text-primary animate-pulse" />
                     </div>
                     <div className="space-y-1">
                        <h3 className="text-xl font-black italic vibrant-text uppercase underline decoration-primary/50 decoration-2 underline-offset-4">Security Log</h3>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest max-w-[200px] mt-2 leading-relaxed">Always verify screenshots before final approval</p>
                     </div>
                     <div className="w-full space-y-3 pt-4 border-t border-border">
                        <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
                           <span>Live Visitors</span>
                           <span className="text-green-400 font-black flex items-center gap-1.5">
                              <span className="size-1.5 rounded-full bg-green-400 animate-pulse" />
                              {onlineVisitorsCount} Online
                           </span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
                           <span>Daily Visitors</span>
                           <span className="text-white font-black">{visitors.filter(v => isToday(v.lastSeen?.toDate ? v.lastSeen.toDate() : new Date(v.lastSeen || 0))).length} Today</span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-slate-400">
                           <span>New Members</span>
                           <span className="text-white font-black">{users.filter(u => (Date.now() - (u.createdAt?.toDate() || 0)) < 86400000).length} Today</span>
                        </div>
                        <Button 
                          onClick={() => setActiveSection('visitors')}
                          size="sm" 
                          variant="outline" 
                          className="w-full border-primary/20 text-primary hover:bg-primary hover:text-primary-foreground text-[10px] font-black uppercase tracking-wider rounded-xl mt-2"
                        >
                          View Live Visitors Hub
                        </Button>
                     </div>
                  </Card>
               </div>
            </div>
          )}

          {/* Account Activation Requests Section */}
          {activeSection === 'activations' && (
            <div className="space-y-8">
              {/* Header & Quick Activation Fee Settings */}
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-md">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-black uppercase tracking-widest">
                    <ShieldCheck className="size-3.5" />
                    Goldbrick Compliance Desk
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white">
                    Account Activation Requests
                  </h2>
                  <p className="text-white/40 text-xs font-medium">
                    Review incoming user activation proof submissions and audit compliance approvals.
                  </p>
                </div>

                {/* Inline Quick Activation Fee Config */}
                <div className="w-full lg:w-auto bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                      Configured Activation Fee
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="text"
                        value={activationConfig.currency || '$'}
                        onChange={(e) => setActivationConfig({ ...activationConfig, currency: e.target.value })}
                        className="w-16 h-10 bg-background border-border text-center font-black text-sm text-white rounded-xl"
                        placeholder="$"
                      />
                      <Input
                        type="number"
                        value={activationConfig.amount ?? 50}
                        onChange={(e) => setActivationConfig({ ...activationConfig, amount: parseFloat(e.target.value) || 0 })}
                        className="w-36 h-10 bg-background border-border font-black text-sm text-white rounded-xl"
                      />
                    </div>
                  </div>
                  <Button
                    onClick={() => handleSaveActivationConfig()}
                    disabled={isSavingActivationConfig}
                    className="h-10 px-4 bg-primary text-primary-foreground font-black text-[10px] uppercase tracking-widest rounded-xl hover:scale-105 transition-all self-end sm:self-center cursor-pointer"
                  >
                    Save Changes
                  </Button>
                </div>
              </div>

              {/* Filter Tabs & Search Header */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((filter) => {
                    const count = filter === 'all' 
                      ? activationRequests.length 
                      : activationRequests.filter(r => r.status === filter).length;
                    return (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setActivationFilter(filter)}
                        className={`h-10 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                          activationFilter === filter 
                            ? 'bg-primary text-primary-foreground shadow-md' 
                            : 'bg-white/5 hover:bg-white/10 text-white/60 hover:text-white border border-white/5'
                        }`}
                      >
                        <span className="capitalize">{filter}</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                          activationFilter === filter ? 'bg-black/30 text-white' : 'bg-white/10 text-white/70'
                        }`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-white/40" />
                  <Input 
                    placeholder="Search by User or Email..." 
                    className="bg-background border-border h-11 pl-11 rounded-xl text-xs text-white placeholder:text-white/40 shadow-sm"
                    value={activationSearchTerm}
                    onChange={(e) => setActivationSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              {/* Requests Table */}
              <Card className="bg-card border-border rounded-3xl overflow-hidden shadow-md">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-white/5 border-b border-border">
                      <tr>
                        <th className="p-6 text-[10px] font-black uppercase text-white/40">User Profile</th>
                        <th className="p-6 text-[10px] font-black uppercase text-white/40">Activation Fee</th>
                        <th className="p-6 text-[10px] font-black uppercase text-white/40">Submission Date</th>
                        <th className="p-6 text-[10px] font-black uppercase text-white/40">Payment Proof</th>
                        <th className="p-6 text-[10px] font-black uppercase text-white/40">Audit Status</th>
                        <th className="p-6 text-right text-[10px] font-black uppercase text-white/40">Actions / Ledger</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {activationRequests
                        .filter(r => activationFilter === 'all' || r.status === activationFilter)
                        .filter(r => {
                          if (!activationSearchTerm.trim()) return true;
                          const term = activationSearchTerm.toLowerCase();
                          return (
                            r.userName?.toLowerCase().includes(term) ||
                            r.userEmail?.toLowerCase().includes(term) ||
                            r.userId?.toLowerCase().includes(term)
                          );
                        })
                        .map((req) => (
                          <tr key={req.id} className="hover:bg-white/5 transition-all group">
                            <td className="p-6">
                              <div className="flex items-center gap-3">
                                <div className="size-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center font-black italic text-amber-400 text-lg">
                                  {req.userName?.[0]?.toUpperCase() || 'U'}
                                </div>
                                <div>
                                  <p className="font-black text-white italic text-sm group-hover:text-primary transition-colors">
                                    {req.userName || 'Investor'}
                                  </p>
                                  <p className="text-[10px] text-white/40 font-mono font-bold">{req.userEmail}</p>
                                  <p className="text-[9px] text-white/20 font-mono select-all">UID: {req.userId}</p>
                                </div>
                              </div>
                            </td>
                            <td className="p-6">
                              <p className="text-lg font-black italic text-white font-mono">
                                {req.currency || '$'}{Number(req.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </p>
                              <p className="text-[9px] text-white/40 font-bold uppercase tracking-widest mt-0.5">
                                {req.network || 'Vault Wire'}
                              </p>
                            </td>
                            <td className="p-6 text-white/60 font-mono text-xs">
                              {req.submittedAt?.toDate 
                                ? format(req.submittedAt.toDate(), 'MMM dd, yyyy HH:mm') 
                                : req.submittedAt ? String(req.submittedAt) : 'Pending'}
                            </td>
                            <td className="p-6">
                              {req.paymentProof ? (
                                <div className="flex items-center gap-3">
                                  <div 
                                    onClick={() => setSelectedActivationProof(req)}
                                    className="relative size-12 rounded-xl overflow-hidden border border-white/20 cursor-pointer hover:border-primary transition-all shrink-0 bg-black/40 group/thumb"
                                  >
                                    <img 
                                      src={req.paymentProof} 
                                      alt="Proof thumbnail" 
                                      className="w-full h-full object-cover group-hover/thumb:scale-110 transition-transform"
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
                                      <Eye className="size-4 text-white" />
                                    </div>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSelectedActivationProof(req)}
                                    className="h-8 px-2.5 text-[10px] font-black uppercase rounded-lg border-white/10 hover:bg-white/10 text-white cursor-pointer"
                                  >
                                    View Proof
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-white/20 font-mono text-xs italic">No Proof Attached</span>
                              )}
                            </td>
                            <td className="p-6">
                              <Badge className={`uppercase text-[9px] font-black px-2.5 py-1 rounded-md border ${
                                req.status === 'approved' 
                                  ? 'bg-green-500/15 text-green-400 border-green-500/30' 
                                  : req.status === 'rejected' 
                                  ? 'bg-red-500/15 text-red-400 border-red-500/30' 
                                  : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                              }`}>
                                {req.status === 'approved' ? 'APPROVED' : req.status === 'rejected' ? 'REJECTED' : 'PENDING'}
                              </Badge>
                            </td>
                            <td className="p-6 text-right">
                              {req.status === 'pending' ? (
                                <div className="flex items-center justify-end gap-2">
                                  <Button 
                                    size="sm" 
                                    className="h-9 bg-green-600 hover:bg-green-500 text-white font-black text-[10px] uppercase rounded-xl px-4 transition-all shadow-md cursor-pointer"
                                    onClick={() => setApprovingActivation(req)}
                                  >
                                    <Check className="size-3.5 mr-1" /> Approve
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    className="h-9 border-red-500/30 text-red-400 hover:bg-red-500/20 text-[10px] font-black uppercase rounded-xl px-3 transition-all cursor-pointer"
                                    onClick={() => {
                                      setRejectingActivation(req);
                                      setRejectionReasonInput('Your activation payment could not be verified. Please review the payment details and submit valid proof.');
                                    }}
                                  >
                                    <X className="size-3.5 mr-1" /> Reject
                                  </Button>
                                </div>
                              ) : req.status === 'approved' ? (
                                <div className="text-right">
                                  <p className="text-green-400 text-xs font-bold uppercase tracking-wider">Active Member</p>
                                  <p className="text-[10px] font-mono text-white/40">
                                    Approved by {req.approvedBy?.split('@')[0] || 'Admin'}
                                  </p>
                                </div>
                              ) : (
                                <div className="text-right">
                                  <p className="text-red-400 text-xs font-bold uppercase tracking-wider">Payment Declined</p>
                                  {req.rejectionReason && (
                                    <p className="text-[10px] text-white/50 italic max-w-xs ml-auto line-clamp-2" title={req.rejectionReason}>
                                      "{req.rejectionReason}"
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>

                  {activationRequests.filter(r => activationFilter === 'all' || r.status === activationFilter).length === 0 && (
                    <div className="py-20 text-center text-white/30 italic uppercase font-black text-xs tracking-widest">
                      No activation requests found in this category
                    </div>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* Users Section */}
          {activeSection === 'users' && (
            <div className="space-y-8">
      {/* Search Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
         <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-white/40" />
            <Input 
               placeholder="Search User by Name or Email..." 
               className="bg-background border-border h-14 pl-12 rounded-2xl focus:ring-1 focus:ring-primary/40 text-sm text-white placeholder:text-white/40 shadow-sm"
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
            />
         </div>
         <div className="text-[10px] text-white/40 font-black uppercase tracking-[0.2em]">{filteredUsers.length} TOTAL USERS</div>
      </div>

               <Card className="bg-card border-border rounded-3xl overflow-hidden shadow-md">
                  {/* Mobile Card View (avoids horizontal scroll hiding actions on phones) */}
                  <div className="md:hidden divide-y divide-border">
                     {filteredUsers.map(u => {
                       const fin = getUserFinancialBreakdown(u);
                       return (
                       <div key={u.id} className="p-5 space-y-4">
                          <div className="flex items-start justify-between gap-3">
                             <div className="flex items-center gap-3 min-w-0">
                                <div className="size-11 rounded-2xl bg-white/5 border border-border flex items-center justify-center font-black italic text-primary text-lg shrink-0">
                                   {u.displayName?.[0]?.toUpperCase() || 'U'}
                                </div>
                                <div className="min-w-0">
                                   <p className="font-black text-white italic text-sm truncate">{u.displayName}</p>
                                   <p className="text-[11px] text-white/50 font-mono font-bold truncate">{u.email}</p>
                                   <p className="text-[10px] font-mono text-white/30 mt-0.5">REF: {u.referralCode || 'NONE'}</p>
                                </div>
                             </div>
                             <div className="flex items-center justify-end gap-1.5 shrink-0">
                                {u.accountStatus === 'inactive' ? (
                                  <Badge className="uppercase text-[8px] font-black px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/15 text-amber-400">
                                     INACTIVE
                                  </Badge>
                                ) : (
                                  <Badge className="uppercase text-[8px] font-black px-2 py-0.5 rounded-md border border-green-500/30 bg-green-500/15 text-green-400">
                                     ACTIVE
                                  </Badge>
                                )}
                                <Badge className={`uppercase text-[8px] font-black px-2 py-0.5 rounded-md border-none ${u.status === 'active' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                   {u.status}
                                </Badge>
                             </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-background/80 border border-white/10 p-3">
                             <div className="min-w-0">
                                <p className="text-[8px] font-black uppercase tracking-widest text-white/40">Balance</p>
                                <p className="text-xs font-black italic text-white font-mono tabular-nums truncate mt-0.5">{formatUsd(fin.balance)}</p>
                             </div>
                             <div className="min-w-0">
                                <p className="text-[8px] font-black uppercase tracking-widest text-emerald-400/70">Earnings</p>
                                <p className="text-xs font-black italic text-emerald-400 font-mono tabular-nums truncate mt-0.5">{formatUsd(fin.totalEarnings)}</p>
                             </div>
                             <div className="min-w-0">
                                <p className="text-[8px] font-black uppercase tracking-widest text-primary/70">Invested</p>
                                <p className="text-xs font-black italic text-primary font-mono tabular-nums truncate mt-0.5">{formatUsd(fin.totalInvested)}</p>
                             </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                             <Button
                               size="sm"
                               variant="outline"
                               className="h-9 border-primary/40 bg-primary/10 text-[10px] font-black uppercase rounded-xl hover:bg-primary hover:text-primary-foreground text-primary cursor-pointer gap-1.5"
                               onClick={() => openFinancialEditor(u)}
                             >
                                <SlidersHorizontal size={12} />
                                Edit Financials
                             </Button>
                             {u.accountStatus === 'inactive' ? (
                               <Button
                                 size="sm"
                                 className="h-9 bg-green-600/20 text-green-400 border border-green-500/30 hover:bg-green-600 hover:text-white text-[10px] font-black uppercase rounded-xl px-3 transition-colors cursor-pointer"
                                 onClick={() => handleDirectActivateUser(u)}
                               >
                                  Activate
                               </Button>
                             ) : (
                               <Button
                                 size="sm"
                                 variant="outline"
                                 className="h-9 bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-white text-[10px] font-black uppercase rounded-xl px-3 transition-colors cursor-pointer"
                                 onClick={() => setDeactivatingUser(u)}
                               >
                                  Deactivate
                               </Button>
                             )}
                             <Button
                               size="icon"
                               variant="ghost"
                               className={`size-9 rounded-xl transition-all cursor-pointer ${u.status === 'active' ? 'text-red-500 hover:bg-red-500/10' : 'text-green-500 hover:bg-green-500/10'}`}
                               onClick={() => handleToggleUserStatus(u)}
                               title={u.status === 'active' ? 'Suspend Account' : 'Unsuspend Account'}
                             >
                                <ShieldAlert size={18} />
                             </Button>
                             {isProtectedAdminUser(u) ? (
                               <Badge className="uppercase text-[9px] font-black px-2.5 py-1 rounded-lg border border-primary/30 bg-primary/10 text-primary flex items-center gap-1 ml-auto">
                                 <ShieldCheck size={12} />
                                 Admin
                               </Badge>
                             ) : (
                               <Button
                                 type="button"
                                 size="sm"
                                 variant="outline"
                                 className="h-9 bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-600 hover:text-white text-[10px] font-black uppercase rounded-xl px-3 transition-colors cursor-pointer gap-1.5 ml-auto"
                                 onClick={() => setDeletingUser(u)}
                                 title="Permanently Delete Account"
                               >
                                 <Trash2 size={13} />
                                 Delete Account
                               </Button>
                             )}
                          </div>
                       </div>
                       );
                     })}
                     {filteredUsers.length === 0 && (
                       <div className="py-16 text-center text-white/30 italic uppercase font-black text-xs tracking-widest">
                         No users found
                       </div>
                     )}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                     <table className="w-full text-left">
                        <thead className="bg-white/5 border-b border-border">
                           <tr>
                              <th className="p-6 text-[10px] font-black uppercase text-white/40">User Profile</th>
                              <th className="p-6 text-[10px] font-black uppercase text-white/40">Financials</th>
                              <th className="p-6 text-[10px] font-black uppercase text-white/40">Referral ID</th>
                              <th className="p-6 text-[10px] font-black uppercase text-white/40">Account Status</th>
                              <th className="p-6 text-[10px] font-black uppercase text-white/40">Access</th>
                              <th className="p-6 text-right text-[10px] font-black uppercase text-white/40">Actions</th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                           {filteredUsers.map(u => {
                             const fin = getUserFinancialBreakdown(u);
                             return (
                             <tr key={u.id} className="hover:bg-white/5 transition-all group">
                                <td className="p-6">
                                   <div className="flex items-center gap-4">
                                      <div className="size-12 rounded-2xl bg-white/5 border border-border flex items-center justify-center font-black italic text-primary text-xl">
                                         {u.displayName?.[0]?.toUpperCase() || 'U'}
                                      </div>
                                      <div>
                                         <p className="font-black text-white italic text-base group-hover:text-primary transition-colors">{u.displayName}</p>
                                         <p className="text-[10px] text-white/40 font-mono tracking-tight font-bold italic">{u.email}</p>
                                      </div>
                                   </div>
                                </td>
                                <td className="p-6">
                                   <p className="text-lg font-black italic text-white font-mono tabular-nums">{formatUsd(fin.balance)}</p>
                                   <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] font-mono tabular-nums mt-1">
                                      <span className="text-emerald-400 font-bold">
                                        Earnings: {formatUsd(fin.totalEarnings)}
                                      </span>
                                      <span className="text-white/25">•</span>
                                      <span className="text-primary font-bold">
                                        Invested: {formatUsd(fin.totalInvested)}
                                      </span>
                                   </div>
                                </td>
                                <td className="p-6">
                                   <p className="text-xs font-mono font-bold text-white/40 select-all">{u.referralCode || 'NONE'}</p>
                                </td>
                                <td className="p-6">
                                   {u.accountStatus === 'inactive' ? (
                                     <Badge className="uppercase text-[9px] font-black px-2.5 py-1 rounded-md border border-amber-500/30 bg-amber-500/15 text-amber-400 flex items-center gap-1.5 w-fit">
                                        <span className="size-1.5 rounded-full bg-amber-400" />
                                        INACTIVE
                                     </Badge>
                                   ) : (
                                     <Badge className="uppercase text-[9px] font-black px-2.5 py-1 rounded-md border border-green-500/30 bg-green-500/15 text-green-400 flex items-center gap-1.5 w-fit">
                                        <span className="size-1.5 rounded-full bg-green-400" />
                                        ACTIVE
                                     </Badge>
                                   )}
                                </td>
                                <td className="p-6">
                                   <Badge className={`uppercase text-[9px] font-black px-2 py-0.5 rounded-md border-none ${u.status === 'active' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                      {u.status}
                                   </Badge>
                                </td>
                                <td className="p-6 text-right">
                                   <div className="flex items-center justify-end gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-9 border-primary/40 bg-primary/10 text-[10px] font-black uppercase rounded-xl hover:bg-primary hover:text-primary-foreground text-primary cursor-pointer gap-1.5 px-3"
                                        onClick={() => openFinancialEditor(u)}
                                      >
                                         <SlidersHorizontal size={12} />
                                         Edit Financials
                                      </Button>
                                      {u.accountStatus === 'inactive' ? (
                                        <Button 
                                          size="sm" 
                                          className="h-9 bg-green-600/20 text-green-400 border border-green-500/30 hover:bg-green-600 hover:text-white text-[10px] font-black uppercase rounded-xl px-3 transition-colors cursor-pointer"
                                          onClick={() => handleDirectActivateUser(u)}
                                        >
                                           Activate
                                        </Button>
                                      ) : (
                                        <Button 
                                          size="sm" 
                                          variant="outline"
                                          className="h-9 bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-white text-[10px] font-black uppercase rounded-xl px-3 transition-colors cursor-pointer"
                                          onClick={() => setDeactivatingUser(u)}
                                        >
                                           Deactivate
                                        </Button>
                                      )}
                                      <Button 
                                        size="icon" 
                                        variant="ghost" 
                                        className={`size-9 rounded-xl transition-all ${u.status === 'active' ? 'text-red-500 hover:bg-red-500/10' : 'text-green-500 hover:bg-green-500/10'}`}
                                        onClick={() => handleToggleUserStatus(u)}
                                        title={u.status === 'active' ? 'Suspend Account' : 'Unsuspend Account'}
                                      >
                                         <ShieldAlert size={18} />
                                      </Button>
                                      {isProtectedAdminUser(u) ? (
                                        <Badge className="uppercase text-[9px] font-black px-2.5 py-1 rounded-lg border border-primary/30 bg-primary/10 text-primary flex items-center gap-1">
                                          <ShieldCheck size={12} />
                                          Admin
                                        </Badge>
                                      ) : (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          className="h-9 bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-600 hover:text-white text-[10px] font-black uppercase rounded-xl px-3 transition-colors cursor-pointer gap-1.5"
                                          onClick={() => setDeletingUser(u)}
                                          title="Permanently Delete Account"
                                        >
                                          <Trash2 size={13} />
                                          Delete Account
                                        </Button>
                                      )}
                                   </div>
                                </td>
                             </tr>
                             );
                           })}
                        </tbody>
                     </table>
                  </div>
               </Card>
            </div>
          )}

          {/* Investment (Plans) Section */}
          {activeSection === 'investment' && (
            <div className="space-y-10">
               <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <header>
                    <h2 className="text-2xl sm:text-3xl font-black italic vibrant-text tracking-tighter uppercase underline decoration-primary/50 decoration-4 underline-offset-8">Investment Plans</h2>
                    <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mt-4">Manage plans users can invest in</p>
                  </header>
                  <Button onClick={() => { setEditingPlan(null); setIsPlanModalOpen(true); }} className="bg-primary text-primary-foreground font-black uppercase text-xs h-12 px-6 sm:px-8 rounded-2xl shadow-lg shadow-primary/20 hover:scale-105 transition-all w-full sm:w-auto cursor-pointer">
                     <Plus className="mr-2 size-5" /> New Plan
                  </Button>
               </div>

               {/* AI Arbitrage Bot & Yield Infrastructure Banner */}
               <Card className="bg-gradient-to-r from-card via-[#0F131D] to-card border border-primary/30 rounded-[2.5rem] overflow-hidden shadow-2xl">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-8 items-center">
                     <div className="lg:col-span-8 space-y-3">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-mono font-bold uppercase tracking-wider">
                           <Cpu size={12} />
                           <span>Institutional High-Frequency Trading Core</span>
                        </div>
                        <h3 className="text-2xl font-black italic uppercase text-white tracking-tight">
                           Autonomous Quantitative Trading Robots Active
                        </h3>
                        <p className="text-xs text-white/70 leading-relaxed max-w-2xl font-medium">
                           Your Goldbrick Investment Plans are powered by institutional automated arbitrage models. High-frequency liquidity nodes continuously execute micro-arbitrage spreads across global spot and derivatives order books to deliver predictable returns for active investment tiers.
                        </p>
                        <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] font-mono text-white/50">
                           <span className="flex items-center gap-1.5 text-emerald-400">
                              <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                              Bot Engine Status: Online & Arbitraging
                           </span>
                           <span>•</span>
                           <span>Latency: 1.2ms</span>
                           <span>•</span>
                           <span>Multi-Venue Slippage: 0.00%</span>
                        </div>
                     </div>

                     <div className="lg:col-span-4 flex items-center justify-center gap-3">
                        <div className="relative group overflow-hidden rounded-2xl border border-primary/30 shadow-xl bg-black/60 w-36 h-48">
                           <img 
                              src="/Bot.jpg" 
                              alt="Goldbrick Trading Robot" 
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                           />
                           <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent flex items-end p-2.5">
                              <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 font-mono">
                                 BTC Arbitrage Bot
                              </span>
                           </div>
                        </div>

                        <div className="relative group overflow-hidden rounded-2xl border border-primary/30 shadow-xl bg-black/60 w-36 h-48">
                           <img 
                              src="/Bot2.jpg" 
                              alt="Goldbrick Institutional Bot" 
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                           />
                           <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent flex items-end p-2.5">
                              <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 font-mono">
                                 ETH Liquidity Node
                              </span>
                           </div>
                        </div>
                     </div>
                  </div>
               </Card>

               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {plans.map(plan => (
                      <Card key={plan.id} className="bg-card border-border rounded-[2.5rem] overflow-hidden group hover:border-primary/50 transition-all shadow-md relative border">
                        <div className="h-2 w-full bg-white/5 group-hover:bg-primary transition-all duration-700" />
                        <CardContent className="p-8">
                           <div className="flex justify-between items-start mb-8">
                              <div>
                                 <h3 className="text-2xl font-black italic uppercase tracking-tighter group-hover:text-primary transition-colors text-white">{plan.name}</h3>
                                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">GOLDBRICK MASTER PLAN</p>
                              </div>
                           </div>

                           <div className="grid grid-cols-2 gap-4 font-mono">
                              <div className="p-4 bg-white/5 rounded-2xl border border-border">
                                 <p className="text-[8px] uppercase tracking-widest text-slate-400 mb-1">Yield / ROI</p>
                                 <p className="text-xl text-green-600 font-black italic">
                                   {plan.profitType === 'fixed' ? `$${plan.profitValue}` : `${plan.profitValue || plan.dailyROI || 0}%`}
                                 </p>
                              </div>
                              <div className="p-4 bg-white/5 rounded-2xl border border-border">
                                 <p className="text-[8px] uppercase tracking-widest text-slate-400 mb-1">Duration</p>
                                 <p className="text-xl text-white font-black italic">{plan.durationDays ? `${plan.durationDays}d` : `${plan.durationHours || 0}h`}</p>
                              </div>
                              <div className="p-4 bg-white/5 rounded-2xl border border-border col-span-2">
                                 <p className="text-[8px] uppercase tracking-widest text-slate-400 mb-1">Entry Amount</p>
                                 <p className="text-base text-white font-black italic">${plan.minDeposit?.toLocaleString()} - ${plan.maxDeposit?.toLocaleString()}</p>
                              </div>
                           </div>

                           <div className="mt-8 flex gap-3">
                              <Button 
                                className="flex-1 h-12 bg-background border border-border text-primary font-black uppercase text-[10px] rounded-2xl hover:bg-primary hover:text-primary-foreground transition-all gap-2 shadow-sm" 
                                onClick={() => { setEditingPlan(plan); setIsPlanModalOpen(true); }}
                              >
                                 <Edit2 size={14} /> Edit Plan Settings
                              </Button>
                              <Button 
                                variant="ghost"
                                size="icon"
                                className="h-12 w-12 rounded-2xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-sm border border-transparent hover:border-red-500"
                                onClick={() => handleDeletePlan(plan.id)}
                              >
                                 <Trash2 size={16} />
                              </Button>
                           </div>
                        </CardContent>
                     </Card>
                  ))}
               </div>
            </div>
          )}

          {/* Deposit Section */}
          {activeSection === 'deposit' && (
            <div className="space-y-8">
               <Card className="bg-card border-border rounded-[2.5rem] overflow-hidden shadow-md border">
                  <CardHeader className="bg-white/5 p-8 border-b border-border">
                      <CardTitle className="text-2xl font-black italic vibrant-text tracking-tighter uppercase">Deposit Approvals</CardTitle>
                      <CardDescription className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mt-1 font-mono">Verify and approve money deposits</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                      <div className="overflow-x-auto">
                         <table className="w-full text-left">
                            <thead className="bg-white/5 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                               <tr>
                                  <th className="p-6">Date</th>
                                  <th className="p-6">User</th>
                                  <th className="p-6">Amount</th>
                                  <th className="p-6">Coin</th>
                                  <th className="p-6">Status</th>
                                  <th className="p-6 text-right">Actions</th>
                               </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                               {transactions.filter(t => t.type === 'deposit').map(tx => (
                                 <tr key={tx.id} className="hover:bg-white/5 transition-all group">
                                    <td className="p-6 text-[10px] font-mono font-bold text-slate-400">
                                       {tx.createdAt ? format(tx.createdAt.toDate(), 'MMM dd, HH:mm') : 'Now'}
                                    </td>
                                    <td className="p-6">
                                       <p className="font-black text-white italic uppercase tracking-tighter group-hover:text-primary transition-colors">{tx.userName}</p>
                                       <p className="text-[10px] text-slate-400 font-mono tracking-tight font-bold italic">{tx.userEmail}</p>
                                    </td>
                                    <td className="p-6">
                                       {tx.status === 'pending' && (!tx.amount || Number(tx.amount) <= 0 || tx.amountPendingAdmin) ? (
                                         <div className="space-y-0.5">
                                           <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                                             Pending Admin Amount
                                           </span>
                                           <p className="text-[10px] text-slate-400 font-mono">Set USD value on approval</p>
                                         </div>
                                       ) : (
                                         <p className="text-2xl font-black italic text-primary tracking-tighter font-mono">${tx.amount?.toLocaleString()}</p>
                                       )}
                                    </td>
                                    <td className="p-6 text-[10px] font-black uppercase italic text-slate-400">
                                       {tx.currency} ({tx.network})
                                    </td>
                                    <td className="p-6">
                                       <Badge className={`rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-widest border-none ${tx.status === 'pending' ? 'bg-primary text-primary-foreground animate-pulse' : tx.status === 'approved' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                          {tx.status}
                                       </Badge>
                                    </td>
                                    <td className="p-6 text-right">
                                       <div className="flex items-center justify-end gap-3">
                                          <Button size="icon" variant="ghost" className="size-10 rounded-xl bg-background border border-border hover:bg-white/5 text-slate-400 hover:text-white" onClick={() => { setSelectedTx(tx); setIsReceiptOpen(true); }} title="Inspect Proof & Set Amount">
                                             <Eye size={18} />
                                          </Button>
                                          {tx.status === 'pending' && (
                                            <>
                                              <Button size="icon" className="size-10 rounded-xl bg-green-500 hover:bg-green-600 text-white shadow-lg shadow-green-500/20" onClick={() => openDepositApprovalModal(tx)} title="Set Amount & Approve Deposit">
                                                 <Check size={18} />
                                              </Button>
                                              <Button size="icon" className="size-10 rounded-xl bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/20" onClick={() => handleRejectTransaction(tx)} title="Reject Deposit">
                                                 <X size={18} />
                                              </Button>
                                            </>
                                          )}
                                       </div>
                                    </td>
                                 </tr>
                               ))}
                            </tbody>
                         </table>
                      </div>
                  </CardContent>
               </Card>
            </div>
          )}

          {/* Withdrawal Section */}
          {activeSection === 'withdrawal' && (
            <div className="space-y-8">
               <Card className="bg-card border-border rounded-[2.5rem] overflow-hidden shadow-md border">
                  <CardHeader className="bg-white/5 p-8 border-b border-border">
                      <CardTitle className="text-2xl font-black italic vibrant-text tracking-tighter uppercase italic">Withdraw Approvals</CardTitle>
                      <CardDescription className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mt-1 font-mono">Approve or reject money withdrawals</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                      <div className="overflow-x-auto">
                         <table className="w-full text-left">
                            <thead className="bg-white/5 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                               <tr>
                                  <th className="p-6">Date</th>
                                  <th className="p-6">User</th>
                                  <th className="p-6">Amount</th>
                                  <th className="p-6">Destination</th>
                                  <th className="p-6">Status</th>
                                  <th className="p-6 text-right">Actions</th>
                               </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                               {transactions.filter(t => t.type === 'withdrawal').map(tx => (
                                 <tr key={tx.id} className="hover:bg-white/5 transition-all group">
                                    <td className="p-6 text-[10px] font-mono font-bold text-slate-400">
                                       {tx.createdAt ? format(tx.createdAt.toDate(), 'MMM dd, HH:mm') : 'Now'}
                                    </td>
                                    <td className="p-6">
                                       <p className="font-black text-white italic uppercase tracking-tighter group-hover:text-primary transition-colors">{tx.userName}</p>
                                       <p className="text-[10px] text-slate-400 font-mono tracking-tight font-bold italic">{tx.userEmail}</p>
                                    </td>
                                    <td className="p-6">
                                       <p className="text-2xl font-black italic text-orange-600 tracking-tighter font-mono">${tx.amount?.toLocaleString()}</p>
                                    </td>
                                    <td className="p-6">
                                       <div className="max-w-[150px]">
                                          <p className="text-[9px] font-black text-slate-400 uppercase italic mb-1">{tx.currency} Wallet</p>
                                          <p className="text-[8px] font-mono text-slate-300 truncate bg-background p-2 rounded-lg border border-border select-all" title={tx.walletAddress}>{tx.walletAddress || 'No Address'}</p>
                                       </div>
                                    </td>
                                    <td className="p-6">
                                       <Badge className={`rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-widest border-none ${tx.status === 'pending' ? 'bg-primary text-primary-foreground animate-pulse' : tx.status === 'approved' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                          {tx.status}
                                       </Badge>
                                    </td>
                                    <td className="p-6 text-right">
                                       <div className="flex items-center justify-end gap-3">
                                          {tx.status === 'pending' && (
                                            <>
                                              <Button size="icon" className="size-10 rounded-xl bg-green-500 hover:bg-green-600 text-white shadow-lg shadow-green-200" onClick={() => handleApproveTransaction(tx)}>
                                                 <Check size={18} />
                                              </Button>
                                              <Button size="icon" className="size-10 rounded-xl bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-200" onClick={() => handleRejectTransaction(tx)}>
                                                 <X size={18} />
                                              </Button>
                                            </>
                                          )}
                                       </div>
                                    </td>
                                 </tr>
                               ))}
                            </tbody>
                         </table>
                      </div>
                  </CardContent>
               </Card>
            </div>
          )}

          {/* Chat Section (Full-Page Mobile Optimized) */}
          {activeSection === 'chat' && (
            <div className="flex-1 min-h-0 h-full flex flex-col">
               <AdminChatManager users={users} visitors={visitors} />
            </div>
          )}

          {/* Wallets Manager Section */}
          {activeSection === 'wallets' && (
            <div className="space-y-10">
               <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <header>
                    <h2 className="text-2xl sm:text-3xl font-black italic vibrant-text tracking-tighter uppercase underline decoration-primary/50 decoration-4 underline-offset-8">Crypto Wallets</h2>
                    <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest mt-4">Manage addresses where users send their deposits</p>
                  </header>
                  <Button onClick={() => {
                      setEditingWallet(null);
                      setIsWalletModalOpen(true);
                  }} className="bg-primary text-primary-foreground font-black uppercase text-xs h-12 px-6 sm:px-8 rounded-2xl shadow-lg shadow-primary/20 hover:scale-105 transition-all w-full sm:w-auto cursor-pointer">
                     <Plus className="mr-2 size-5" /> Add New Wallet
                  </Button>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                  {wallets.map(w => (
                    <Card key={w.id} className="bg-card border-border rounded-[2rem] overflow-hidden group hover:border-primary/50 transition-all shadow-md relative border">
                       <div className="h-2 w-full bg-white/5 group-hover:bg-primary transition-all duration-700" />
                       <CardContent className="p-6 sm:p-8">
                          <div className="flex flex-col gap-5 mb-6">
                             <div className="flex items-center gap-4">
                                <div className="size-14 sm:size-16 rounded-2xl bg-white p-1 border-2 border-primary/10 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
                                   {w.qrCodeUrl ? (
                                     <img src={w.qrCodeUrl} alt="QR" className="w-full h-full object-contain" />
                                   ) : (
                                     <QrCode className="text-slate-200 size-8" />
                                   )}
                                </div>
                                <div className="min-w-0">
                                   <h3 className="text-xl font-black italic uppercase tracking-tighter text-white group-hover:text-primary transition-colors truncate">{w.currency}</h3>
                                   <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest truncate">{w.network} NETWORK</p>
                                </div>
                             </div>
                              <div className="flex flex-col sm:flex-row gap-2 w-full">
                                 <Button 
                                   className="flex-1 h-11 bg-background border border-border text-primary font-black uppercase text-[10px] rounded-2xl hover:bg-primary hover:text-primary-foreground transition-all gap-2 px-4 shadow-sm cursor-pointer" 
                                   onClick={() => {
                                     setEditingWallet(w);
                                     setIsWalletModalOpen(true);
                                   }}
                                 >
                                    <Edit2 size={14} /> Edit Wallet
                                 </Button>
                                 <Button 
                                   variant="ghost"
                                   className="h-11 px-4 text-red-500 hover:bg-red-500/10 hover:text-red-400 rounded-2xl text-[10px] font-black uppercase transition-all border border-red-500/20 cursor-pointer"
                                   onClick={() => handleDeleteWallet(w.id)}
                                 >
                                    <Trash2 size={14} className="mr-1.5" /> Delete
                                 </Button>
                              </div>
                          </div>

                          <div className="bg-white/5 p-4 rounded-xl border border-border">
                             <p className="text-[9px] font-black text-slate-400 uppercase mb-2">Public Address</p>
                             <p className="text-[11px] font-mono text-slate-300 break-all bg-background p-3 rounded-lg border border-border select-all">{w.address}</p>
                          </div>
                       </CardContent>
                    </Card>
                  ))}
               </div>
            </div>
          )}

          {/* Settings Section */}
          {activeSection === 'settings' && (
            <div className="space-y-10 pb-10">
               <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Account Activation Fee Card */}
                  <Card className="bg-card border-border rounded-3xl overflow-hidden shadow-md border-t-4 border-t-amber-500 border">
                    <CardHeader className="p-8 border-b border-border bg-white/5">
                      <CardTitle className="text-lg font-black uppercase italic tracking-tighter flex items-center gap-3 text-white">
                        <ShieldCheck className="size-5 text-amber-400" /> Account Activation
                      </CardTitle>
                      <CardDescription className="text-white/40 text-xs font-medium">
                        Configure the mandatory account activation fee and client currency requirements
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                            Currency Symbol / Code
                          </Label>
                          <Input
                            type="text"
                            placeholder="$"
                            className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl text-white"
                            value={activationConfig.currency || '$'}
                            onChange={(e) => setActivationConfig({ ...activationConfig, currency: e.target.value })}
                          />
                        </div>
                        <div className="space-y-3">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                            Activation Fee ($)
                          </Label>
                          <Input
                            type="number"
                            placeholder="50"
                            className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl text-white"
                            value={activationConfig.amount ?? 50}
                            onChange={(e) => setActivationConfig({ ...activationConfig, amount: parseFloat(e.target.value) || 0 })}
                          />
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <ShieldAlert className="size-4 shrink-0" /> Policy Configuration
                        </p>
                        <p className="text-[11px] text-white/70">
                          Inactive accounts will be prompted for this exact fee on their dashboard and deposit activation page. Updating this fee only applies to new activation requests.
                        </p>
                      </div>

                      <Button
                        type="button"
                        disabled={isSavingActivationConfig}
                        onClick={() => handleSaveActivationConfig()}
                        className="h-12 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black uppercase text-[10px] tracking-widest transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                      >
                        {isSavingActivationConfig ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </CardContent>
                  </Card>

                  <Card className="bg-card border-border rounded-3xl overflow-hidden shadow-md border-t-4 border-t-primary border">
                      <CardHeader className="p-8 border-b border-border bg-white/5">
                         <CardTitle className="text-lg font-black uppercase italic tracking-tighter flex items-center gap-3 text-white">
                           <CreditCard className="size-5 text-primary" /> Withdrawal Rules
                         </CardTitle>
                      </CardHeader>
                      <CardContent className="p-8 space-y-6">
             <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Min Amount ($)</Label>
                   <Input 
                     type="number" 
                     className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl text-white placeholder:text-slate-200" 
                     value={config.minWithdrawal}
                     onChange={(e) => setConfig({...config, minWithdrawal: parseFloat(e.target.value)})}
                   />
                </div>
                <div className="space-y-3">
                   <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Max Amount ($)</Label>
                   <Input 
                     type="number" 
                     className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl text-white placeholder:text-slate-200" 
                     value={config.maxWithdrawal}
                     onChange={(e) => setConfig({...config, maxWithdrawal: parseFloat(e.target.value)})}
                   />
                </div>
             </div>
                         <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-3">
                               <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Withdraw Fee</Label>
                               <div className="flex gap-2">
                                  <Input 
                                    type="number" 
                                    className="bg-background border-border h-14 flex-1 font-black italic text-lg px-4 rounded-xl text-white" 
                                    value={config.withdrawalFee}
                                    onChange={(e) => setConfig({...config, withdrawalFee: parseFloat(e.target.value)})}
                                  />
                                  <Select 
                                    value={config.withdrawalFeeType} 
                                    onValueChange={(val) => setConfig({...config, withdrawalFeeType: val})}
                                  >
                                    <SelectTrigger className="w-20 bg-background border-border h-14 font-black text-xs rounded-xl text-white">
                                       <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-card border-border text-white">
                                       <SelectItem value="percentage">%</SelectItem>
                                       <SelectItem value="fixed">$</SelectItem>
                                    </SelectContent>
                                  </Select>
                               </div>
                            </div>
                            <div className="space-y-3">
                               <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Referral Bonus ($)</Label>
                               <Input 
                                 type="number" 
                                 className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl text-white" 
                                 value={config.referralBonus}
                                 onChange={(e) => setConfig({...config, referralBonus: parseFloat(e.target.value)})}
                               />
                            </div>
                         </div>
                      </CardContent>
                  </Card>

                  <Card className="bg-card border-border rounded-[2.5rem] overflow-hidden shadow-md border">
                      <CardHeader className="p-8 border-b border-border bg-white/5">
                         <CardTitle className="text-lg font-black uppercase italic tracking-tighter flex items-center gap-3 text-white">
                           <Globe className="size-5 text-primary" /> Contact & Information
                         </CardTitle>
                      </CardHeader>
                      <CardContent className="p-8 space-y-6">
                         <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">WhatsApp Group Link</Label>
                            <Input 
                              placeholder="https://chat.whatsapp.com/..." 
                              className="bg-background border-border h-14 px-4 rounded-xl font-medium text-white placeholder:text-slate-400" 
                              value={config.whatsappLink}
                              onChange={(e) => setConfig({...config, whatsappLink: e.target.value})}
                            />
                         </div>
                         <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Admin Chat Link (Support Page)</Label>
                            <Input 
                              placeholder="https://t.me/admin or support link" 
                              className="bg-background border-border h-14 px-4 rounded-xl font-medium text-white placeholder:text-slate-400" 
                              value={config.contactLink}
                              onChange={(e) => setConfig({...config, contactLink: e.target.value})}
                            />
                         </div>
                         <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Deposit Receipt Instructions</Label>
                            <textarea 
                               className="w-full bg-background border-border p-4 rounded-xl font-medium text-white placeholder:text-slate-400 h-32 focus:outline-none focus:ring-1 focus:ring-primary/40 text-sm shadow-sm"
                               placeholder="Instructions shown to users on deposit page..."
                               value={config.depositInstruction}
                               onChange={(e) => setConfig({...config, depositInstruction: e.target.value})}
                            />
                         </div>

                         <div className="pt-6 border-t border-border space-y-4">
                            <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Platform Controls</Label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                               <Button 
                                 type="button"
                                 variant="outline" 
                                 className={`h-12 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all ${config.pwaEnabled !== false ? 'border-primary text-primary' : 'border-border text-white/40'}`}
                                 onClick={() => setConfig({...config, pwaEnabled: config.pwaEnabled === false ? true : false})}
                               >
                                 {config.pwaEnabled !== false ? 'PWA: Operational' : 'PWA: Disabled'}
                               </Button>
                               <Button 
                                 type="button"
                                 variant="outline" 
                                 className={`h-12 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all ${config.notificationsActive !== false ? 'border-primary text-primary' : 'border-border text-white/40'}`}
                                 onClick={() => setConfig({...config, notificationsActive: config.notificationsActive === false ? true : false})}
                               >
                                 {config.notificationsActive !== false ? 'Alerts: Active' : 'Alerts: Paused'}
                               </Button>
                               <Button 
                                 type="button"
                                 variant="outline" 
                                 className="h-12 rounded-xl font-black uppercase text-[10px] tracking-widest border-primary/50 text-white hover:bg-primary/10"
                                 onClick={async () => {
                                   if (auth.currentUser) {
                                     const token = await requestNotificationPermission(auth.currentUser.uid);
                                     if (token) toast.success('Notifications Synchronized!');
                                     else toast.error('Permission denied or FCM error.');
                                   }
                                 }}
                               >
                                 Sync Push Device
                               </Button>
                            </div>
                         </div>
                      </CardContent>
                  </Card>

                  {/* Email Delivery & Anti-Spam (SMTP) Gateway Card */}
                  <Card className="bg-card border-border rounded-3xl overflow-hidden shadow-md border lg:col-span-2">
                    <CardHeader className="p-8 border-b border-border bg-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <CardTitle className="text-lg font-black uppercase italic tracking-tighter flex items-center gap-3 text-white">
                          <Mail className="size-5 text-primary" /> Email Delivery & Anti-Spam Gateway (SMTP)
                        </CardTitle>
                        <CardDescription className="text-xs text-white/50 mt-1">
                          Configure an authenticated mail server (Gmail, Brevo, SendGrid) to guarantee password reset emails land in user primary inboxes, not Spam.
                        </CardDescription>
                      </div>
                      <Badge className="bg-primary/10 text-primary border border-primary/20 text-[10px] uppercase font-mono px-3 py-1 w-fit">
                        In-Website Reset Active
                      </Badge>
                    </CardHeader>
                    <CardContent className="p-8 space-y-6">
                      <div className="p-4 rounded-2xl bg-primary/5 border border-primary/20 text-xs leading-relaxed text-white/80 space-y-1">
                        <div className="font-black text-primary uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          In-Website Password Reset Standard
                        </div>
                        <p className="text-white/60 text-[11px]">
                          Password reset links automatically redirect users to your branded in-website reset page (<code className="text-primary font-mono">/reset-password</code>), avoiding the generic Firebase app.
                        </p>
                        <p className="text-white/60 text-[11px]">
                          To ensure emails avoid user Spam/Junk filters, connect your custom SMTP credentials below (e.g. Gmail 16-character App Password).
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-1.5">
                            <Server className="w-3 h-3 text-primary" /> SMTP Host
                          </Label>
                          <Input
                            placeholder="smtp.gmail.com"
                            className="bg-background border-border h-14 rounded-xl text-white font-medium"
                            value={smtpConfig.host || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, host: e.target.value })}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                            SMTP Port
                          </Label>
                          <Input
                            type="number"
                            placeholder="587"
                            className="bg-background border-border h-14 rounded-xl text-white font-medium"
                            value={smtpConfig.port || 587}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, port: parseInt(e.target.value, 10) || 587 })}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-1.5">
                            <Mail className="w-3 h-3 text-primary" /> SMTP Username / Email
                          </Label>
                          <Input
                            placeholder="goldbrickexchange31@gmail.com"
                            className="bg-background border-border h-14 rounded-xl text-white font-medium"
                            value={smtpConfig.user || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, user: e.target.value })}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-1.5">
                            <KeyRound className="w-3 h-3 text-primary" /> SMTP App Password
                          </Label>
                          <Input
                            type="password"
                            placeholder="16-character Google App Password (e.g. abcd efgh ijkl mnop)"
                            className="bg-background border-border h-14 rounded-xl text-white font-medium"
                            value={smtpConfig.pass || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, pass: e.target.value })}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                            Sender Display Name
                          </Label>
                          <Input
                            placeholder="GoldBrick Security"
                            className="bg-background border-border h-14 rounded-xl text-white font-medium"
                            value={smtpConfig.fromName || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, fromName: e.target.value })}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                            Sender From Email
                          </Label>
                          <Input
                            placeholder="goldbrickexchange31@gmail.com"
                            className="bg-background border-border h-14 rounded-xl text-white font-medium"
                            value={smtpConfig.fromEmail || ''}
                            onChange={(e) => setSmtpConfig({ ...smtpConfig, fromEmail: e.target.value })}
                          />
                        </div>
                      </div>

                      {/* Test Deliverability Bar */}
                      <div className="pt-4 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex-1 w-full flex items-center gap-3">
                          <Input
                            type="email"
                            placeholder="Test recipient email (e.g. benjamingeorge230@gmail.com)"
                            className="bg-background border-border h-12 rounded-xl text-white font-medium flex-1 text-xs"
                            value={testEmailAddress}
                            onChange={(e) => setTestEmailAddress(e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={smtpTesting}
                            onClick={handleTestSmtp}
                            className="h-12 px-5 rounded-xl border-primary/40 bg-primary/10 text-primary font-black uppercase text-[10px] tracking-wider hover:bg-primary/20 transition-all cursor-pointer whitespace-nowrap"
                          >
                            {smtpTesting ? (
                              <span className="flex items-center gap-1.5">
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                Testing...
                              </span>
                            ) : (
                              'Check Deliverability'
                            )}
                          </Button>
                        </div>

                        <Button
                          type="button"
                          disabled={smtpSaving}
                          onClick={handleSaveSmtp}
                          className="h-12 px-6 rounded-xl bg-primary text-primary-foreground font-black uppercase text-[10px] tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer shadow-lg shadow-primary/20 w-full md:w-auto"
                        >
                          {smtpSaving ? 'Saving...' : 'Save SMTP Settings'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
               </div>

               <div className="flex flex-col items-center gap-8">
                  <div className="w-full max-w-sm p-8 bg-white/5 border border-border rounded-[2rem] mb-6 text-center space-y-4">
                    <div className="flex justify-center mb-2">
                       <div className="p-4 rounded-3xl bg-primary/10 border border-primary/20">
                          <Activity size={32} className="text-primary" />
                       </div>
                    </div>
                    <div>
                       <p className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Network Status</p>
                       <div className="flex items-center justify-center gap-2">
                         <div className={`size-3 rounded-full ${userData?.fcmTokens && userData.fcmTokens.length > 0 ? 'bg-green-500 shadow-[0_0_15px_rgba(34,197,94,0.6)]' : 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]'} animate-pulse`} />
                         <span className="text-xs font-black text-white uppercase italic tracking-tighter">
                           {userData?.fcmTokens?.length || 0} ACTIVE SIGNAL NODES
                         </span>
                       </div>
                    </div>
                    
                    <p className="text-[9px] text-slate-400 font-bold uppercase leading-relaxed opacity-60">
                       Sync your device regularly to ensure you receive real-time deposit and message alerts from your investors.
                    </p>
                  </div>
 
                   <div className="w-full max-w-sm grid grid-cols-1 gap-4 mb-10">
                      <Button 
                         variant="outline"
                         className="h-14 bg-white/5 border-primary text-primary font-black uppercase text-[10px] tracking-widest rounded-2xl hover:bg-primary hover:text-white transition-all shadow-xl shadow-primary/5"
                         onClick={async () => {
                            if (!auth.currentUser) return;
                            const tId = toast.loading('Establishing secure GOLDBRICK link...');
                            try {
                               const token = await requestNotificationPermission(auth.currentUser.uid);
                               if (token) toast.success('Signal Active! Device synchronized.', { id: tId });
                               else toast.error('Handshake rejected. Allow notifications.', { id: tId });
                            } catch (e) {
                               toast.error('Protocol failure.', { id: tId });
                            }
                         }}
                      >
                         <Bell className="mr-2 size-4" /> Sync Admin Alerts
                      </Button>
 
                      <Button 
                         className="h-14 bg-primary text-primary-foreground font-black uppercase text-[10px] tracking-widest rounded-2xl hover:scale-[1.02] transition-all shadow-xl shadow-primary/20"
                         onClick={handleTestNotification}
                      >
                         <Send className="mr-2 size-4" /> Run Signal Test
                      </Button>
                   </div>
                  
 
                   <Button className="w-full max-w-sm h-16 bg-white text-black font-black uppercase text-sm rounded-3xl shadow-2xl hover:scale-[1.02] transition-all mb-12 border-none" onClick={handleUpdateConfig}>
                      Commit All Configurations <Check className="ml-2 size-5" />
                   </Button>

                  <Card className="w-full max-w-sm bg-red-500/5 border-red-500/20 rounded-3xl overflow-hidden border">
                    <CardHeader className="p-6 border-b border-red-500/10">
                      <CardTitle className="text-sm font-black uppercase italic tracking-tighter text-red-500 flex items-center gap-2">
                        <Trash2 className="size-4" /> Danger Zone
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-4 italic">
                        Perform a full system reset before site launch. This will delete all user data except admin accounts.
                      </p>
                      <Button 
                        variant="ghost" 
                        className="w-full bg-red-500 text-white font-black uppercase text-[10px] h-12 rounded-2xl hover:bg-red-600 transition-all shadow-md"
                        onClick={handleSystemReset}
                      >
                        Wipe Platform Data
                      </Button>
                    </CardContent>
                  </Card>
               </div>
            </div>
          )}

          {/* Live Visitors Section */}
          {activeSection === 'visitors' && (
            <AdminLiveVisitors visitors={visitors} loading={loading} onRefresh={fetchActiveVisitors} />
          )}
        </div>
      </main>

      {/* Detail Modal */}
      <Dialog open={isReceiptOpen} onOpenChange={setIsReceiptOpen}>
        <DialogContent className="bg-card border-border text-slate-500 max-w-lg rounded-[2rem] p-0 overflow-hidden shadow-2xl border">
           <DialogHeader className="p-6 sm:p-8 bg-white/5 border-b border-border text-center">
              <DialogTitle className="text-2xl font-black italic vibrant-text uppercase">Audit Transaction</DialogTitle>
           </DialogHeader>
           
           <div className="p-6 sm:p-8 space-y-6 max-h-[62vh] overflow-y-auto no-scrollbar">
              {selectedTx && (
                <div className="space-y-6">
                   <div className="grid grid-cols-2 gap-4 bg-white/5 p-5 rounded-2xl border border-border">
                      <div>
                         <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Status</p>
                         <Badge className={`rounded-md px-2 text-[9px] uppercase font-black border-none ${selectedTx.status === 'pending' ? 'bg-primary text-primary-foreground' : selectedTx.status === 'approved' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                            {selectedTx.status}
                         </Badge>
                      </div>
                      <div>
                         <p className="text-[9px] font-black text-slate-400 uppercase mb-1">
                           {selectedTx.type === 'deposit' && selectedTx.status === 'pending' ? 'Submitted Asset' : 'Amount'}
                         </p>
                         {selectedTx.type === 'deposit' && selectedTx.status === 'pending' && (!selectedTx.amount || Number(selectedTx.amount) <= 0 || selectedTx.amountPendingAdmin) ? (
                           <p className="font-bold text-sm text-amber-400">{selectedTx.currency} ({selectedTx.network})</p>
                         ) : (
                           <p className="font-black text-xl italic text-white font-mono">${selectedTx.amount?.toLocaleString()}</p>
                         )}
                      </div>
                      <div className="col-span-2">
                         <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Transaction Hash</p>
                         <p className="text-[10px] font-mono text-primary break-all bg-background p-3 rounded-lg border border-border font-bold">{selectedTx.txHash || 'NOT PROVIDED'}</p>
                      </div>
                   </div>

                   {selectedTx.type === 'deposit' && selectedTx.status === 'pending' && (
                     <div className="p-5 rounded-2xl bg-primary/5 border border-primary/25 space-y-3">
                       <Label className="text-[10px] font-black uppercase tracking-wider text-primary block">
                         Received Deposit Amount to Credit (USD) *
                       </Label>
                       <div className="relative">
                         <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-primary" />
                         <Input
                           type="number"
                           step="0.01"
                           min="0.01"
                           placeholder="Enter exact USD received (e.g. 500)"
                           value={receiptAmountInput}
                           onChange={(e) => setReceiptAmountInput(e.target.value)}
                           className="bg-background border-primary/30 h-12 pl-10 font-mono font-bold text-white text-lg rounded-xl"
                         />
                       </div>
                       <p className="text-[11px] text-white/55 leading-relaxed">
                         Confirm the exact USD equivalent received in your wallet. This amount will be recorded and credited to <span className="text-white font-semibold">{selectedTx.userName || selectedTx.userEmail}</span>.
                       </p>
                     </div>
                   )}

                   {selectedTx.receiptUrl && (
                     <div className="space-y-3">
                        <Label className="text-[10px] font-black uppercase text-center block text-slate-400">Payment Screenshot</Label>
                        <div className="rounded-2xl overflow-hidden border border-border p-2 bg-white/5 group">
                           <img 
                             src={selectedTx.receiptUrl} 
                             alt="Payment Proof" 
                             className="w-full rounded-xl transition-transform duration-500 group-hover:scale-[1.03] cursor-pointer max-h-72 object-contain bg-black/40" 
                             onClick={() => window.open(selectedTx.receiptUrl, '_blank')}
                           />
                        </div>
                        <p className="text-[10px] text-slate-400 text-center">Tap image to view full size</p>
                     </div>
                   )}
                </div>
              )}
           </div>

           <DialogFooter className="p-6 sm:p-8 border-t border-border flex gap-3 bg-white/5">
              {selectedTx?.status === 'pending' && (
                <>
                   <Button variant="ghost" className="flex-1 h-12 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-xl font-black uppercase text-xs" onClick={() => handleRejectTransaction(selectedTx)}>Reject</Button>
                   <Button
                     disabled={isApprovingDeposit}
                     className="flex-1 h-12 bg-green-500 text-white hover:bg-green-600 rounded-xl font-black uppercase shadow-lg shadow-green-500/20 text-xs"
                     onClick={() => {
                       if (selectedTx.type === 'deposit') {
                         const parsed = parseFloat(receiptAmountInput);
                         handleApproveTransaction(selectedTx, parsed);
                       } else {
                         handleApproveTransaction(selectedTx);
                       }
                     }}
                   >
                     {isApprovingDeposit ? 'Crediting...' : selectedTx.type === 'deposit' ? 'Credit & Approve' : 'Approve'}
                   </Button>
                </>
              )}
              {selectedTx?.status !== 'pending' && (
                <Button className="w-full h-12 bg-background border border-border text-slate-400 rounded-xl font-black uppercase text-xs hover:bg-white/5" onClick={() => setIsReceiptOpen(false)}>Close Window</Button>
              )}
           </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Deposit Amount Modal */}
      <Dialog open={Boolean(depositApproveTx)} onOpenChange={(open) => { if (!open) { setDepositApproveTx(null); setDepositAmountInput(''); } }}>
        <DialogContent className="bg-card border-border text-white max-w-md rounded-3xl p-0 overflow-hidden shadow-2xl border">
          <DialogHeader className="p-6 bg-white/5 border-b border-border">
            <DialogTitle className="text-xl font-bold text-white flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-green-500/15 border border-green-500/30 flex items-center justify-center text-green-400">
                <DollarSign className="size-5" />
              </div>
              Set Deposit Amount Received
            </DialogTitle>
            <DialogDescription className="text-xs text-white/55 mt-1">
              Verify the crypto payment proof and enter the exact USD amount to credit to this user&apos;s balance.
            </DialogDescription>
          </DialogHeader>

          {depositApproveTx && (
            <div className="p-6 space-y-5">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-white/50">Client</span>
                  <span className="font-bold text-white">{depositApproveTx.userName || 'Investor'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Email</span>
                  <span className="font-mono text-white/80">{depositApproveTx.userEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/50">Asset &amp; Network</span>
                  <span className="font-mono font-bold text-primary">{depositApproveTx.currency} ({depositApproveTx.network})</span>
                </div>
                {depositApproveTx.txHash && (
                  <div className="pt-1 border-t border-white/5">
                    <span className="text-white/40 block mb-0.5">TX Hash</span>
                    <span className="font-mono text-[11px] text-white/80 break-all">{depositApproveTx.txHash}</span>
                  </div>
                )}
              </div>

              {depositApproveTx.receiptUrl && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-white/70">Payment Proof Screenshot</Label>
                    <button
                      type="button"
                      onClick={() => window.open(depositApproveTx.receiptUrl, '_blank')}
                      className="text-[11px] text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      Open full image <ExternalLink className="size-3" />
                    </button>
                  </div>
                  <img
                    src={depositApproveTx.receiptUrl}
                    alt="Deposit receipt"
                    className="w-full max-h-44 object-contain rounded-xl border border-white/10 bg-black/50 cursor-pointer"
                    onClick={() => window.open(depositApproveTx.receiptUrl, '_blank')}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-white">Amount Received (USD) *</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-primary" />
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    autoFocus
                    placeholder="e.g. 1500.00"
                    value={depositAmountInput}
                    onChange={(e) => setDepositAmountInput(e.target.value)}
                    className="bg-background border-primary/40 h-12 pl-10 font-mono font-bold text-lg text-white rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="p-6 border-t border-border bg-white/5 flex gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={isApprovingDeposit}
              onClick={() => { setDepositApproveTx(null); setDepositAmountInput(''); }}
              className="flex-1 h-11 rounded-xl text-white/60 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isApprovingDeposit || !depositAmountInput || Number(depositAmountInput) <= 0}
              onClick={() => depositApproveTx && handleApproveTransaction(depositApproveTx, parseFloat(depositAmountInput))}
              className="flex-1 h-11 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl shadow-lg shadow-green-500/20"
            >
              {isApprovingDeposit ? 'Crediting...' : 'Approve & Credit Balance'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Plan Modal */}
      <Dialog open={isPlanModalOpen} onOpenChange={setIsPlanModalOpen}>
        <DialogContent className="bg-card border-border text-slate-500 rounded-[2.5rem] p-0 overflow-hidden shadow-2xl border max-w-md">
           <DialogHeader className="p-8 bg-white/5 border-b border-border text-center">
              <DialogTitle className="text-3xl font-black italic vibrant-text uppercase underline decoration-primary decoration-4">Plan Settings</DialogTitle>
           </DialogHeader>
           
           <form onSubmit={handleSavePlan} className="p-8 space-y-6">
              <div className="space-y-3">
                 <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Plan Name</Label>
                 <Input name="name" defaultValue={editingPlan?.name} className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl text-white" placeholder="e.g. PREMIUM PLAN" required />
              </div>
              <div className="grid grid-cols-2 gap-6">
                 <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Min Deposit ($)</Label>
                    <Input name="minDeposit" type="number" defaultValue={editingPlan?.minDeposit} className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl font-mono text-white" required />
                 </div>
                 <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Max Deposit ($)</Label>
                    <Input name="maxDeposit" type="number" defaultValue={editingPlan?.maxDeposit} className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl font-mono text-white" required />
                 </div>
              </div>
               <div className="grid grid-cols-2 gap-6">
                 <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Yield Type</Label>
                    <select name="profitType" defaultValue={editingPlan?.profitType || 'percentage'} className="bg-background border-border h-14 w-full rounded-xl px-4 text-xs font-black uppercase text-white">
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount ($)</option>
                    </select>
                 </div>
                 <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Yield Value</Label>
                    <Input name="profitValue" type="number" step="0.1" defaultValue={editingPlan?.profitValue || editingPlan?.dailyROI} className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl font-mono text-primary" required />
                 </div>
              </div>
              <div className="space-y-3">
                 <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Duration</Label>
                 <div className="flex gap-2">
                    <Input name="duration" type="number" defaultValue={editingPlan?.durationDays || editingPlan?.durationHours} className="bg-background border-border h-14 font-black italic text-lg px-4 rounded-xl font-mono text-white flex-1" required />
                    <select name="durationUnit" defaultValue={editingPlan?.durationHours ? 'hours' : 'days'} className="bg-background border-border h-14 rounded-xl px-4 text-[10px] font-black uppercase text-white">
                      <option value="days">Days</option>
                      <option value="hours">Hours</option>
                    </select>
                 </div>
              </div>
              
              <DialogFooter className="pt-6">
                 <Button type="button" variant="ghost" onClick={() => setIsPlanModalOpen(false)} className="uppercase text-[10px] font-black text-slate-400 rounded-xl hover:bg-white/5">Cancel</Button>
                 <Button type="submit" className="bg-primary text-primary-foreground font-black uppercase text-xs h-14 px-8 rounded-2xl shadow-lg shadow-primary/20 flex-1">Save Plan</Button>
              </DialogFooter>
           </form>
        </DialogContent>
      </Dialog>

      {/* Wallet Modal */}
      <Dialog open={isWalletModalOpen} onOpenChange={setIsWalletModalOpen}>
        <DialogContent className="bg-card border-border text-slate-500 rounded-[2.5rem] p-0 overflow-hidden shadow-2xl border max-w-md">
           <DialogHeader className="p-8 bg-white/5 border-b border-border text-center">
              <DialogTitle className="text-3xl font-black italic vibrant-text uppercase underline decoration-primary decoration-4">{editingWallet ? 'Edit Wallet' : 'Add Wallet'}</DialogTitle>
           </DialogHeader>
           
           <form key={editingWallet?.id || 'new'} onSubmit={handleSaveWallet} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-6">
                 <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Currency Code</Label>
                    <input 
                       value={walletForm.currency} 
                       onChange={(e) => setWalletForm({...walletForm, currency: e.target.value})}
                       className="bg-background border border-border h-14 font-black italic text-lg px-4 rounded-xl text-white w-full outline-none focus:ring-1 focus:ring-primary/40" 
                       placeholder="BTC" 
                       required 
                    />
                 </div>
                 <div className="space-y-3">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Network</Label>
                    <input 
                       value={walletForm.network} 
                       onChange={(e) => setWalletForm({...walletForm, network: e.target.value})}
                       className="bg-background border border-border h-14 font-black italic text-lg px-4 rounded-xl text-white w-full outline-none focus:ring-1 focus:ring-primary/40" 
                       placeholder="TRC20" 
                       required 
                    />
                 </div>
              </div>
              <div className="space-y-3">
                 <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Wallet Address</Label>
                 <input 
                    value={walletForm.address} 
                    onChange={(e) => setWalletForm({...walletForm, address: e.target.value})}
                    className="bg-background border border-border h-14 font-black italic text-sm px-4 rounded-xl text-white font-mono w-full outline-none focus:ring-1 focus:ring-primary/40" 
                    placeholder="Paste address here" 
                    required 
                 />
              </div>
              <div className="space-y-3">
                 <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">QR Code Image</Label>
                 <div className="flex flex-col gap-3">
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => handleFileUpload(e, 'qrCodeUrl')}
                      className="bg-background border border-border h-12 text-[10px] font-black uppercase cursor-pointer rounded-xl flex items-center justify-center p-2 text-white"
                    />
                    <div className="text-[9px] text-slate-400 font-mono break-all line-clamp-2 bg-white/5 p-2 rounded border border-border">
                       {walletForm.qrCodeUrl ? 'Image loaded' : 'No image selected'}
                    </div>
                 </div>
              </div>
              
              <DialogFooter className="pt-6">
                 <Button type="button" variant="ghost" onClick={() => setIsWalletModalOpen(false)} className="uppercase text-[10px] font-black text-slate-400 rounded-xl hover:bg-white/5">Cancel</Button>
                 <Button type="submit" className="bg-primary text-primary-foreground font-black uppercase text-xs h-14 px-8 rounded-2xl shadow-lg shadow-primary/20 flex-1">Save Wallet</Button>
              </DialogFooter>
           </form>
        </DialogContent>
      </Dialog>

      {/* Approve Activation Confirmation Dialog */}
      <Dialog open={Boolean(approvingActivation)} onOpenChange={(open) => !open && setApprovingActivation(null)}>
        <DialogContent className="bg-card border-border text-white sm:max-w-md rounded-3xl p-6 sm:p-8">
          <DialogHeader>
            <DialogTitle className="text-xl font-black italic uppercase tracking-tight text-white flex items-center gap-2">
              <ShieldCheck className="size-6 text-green-400" />
              Approve account activation?
            </DialogTitle>
            <DialogDescription className="text-white/60 text-xs mt-2 leading-relaxed">
              Approving this request will activate this user's account and instantly grant them full access to the Goldbrick dashboard, investments, and returns.
            </DialogDescription>
          </DialogHeader>
          {approvingActivation && (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 my-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Client</span>
                <span className="font-bold text-white">{approvingActivation.userName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Email</span>
                <span className="font-mono text-white/80">{approvingActivation.userEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Activation Amount</span>
                <span className="font-black text-green-400 font-mono text-sm">
                  {approvingActivation.currency || '$'}{Number(approvingActivation.amount).toLocaleString()}
                </span>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button variant="ghost" onClick={() => setApprovingActivation(null)} className="rounded-xl text-white/60 hover:text-white cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleConfirmApproveActivation} className="bg-green-600 hover:bg-green-500 text-white font-black uppercase text-xs tracking-wider rounded-xl cursor-pointer">
              Approve Activation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Activation Request Dialog */}
      <Dialog open={Boolean(rejectingActivation)} onOpenChange={(open) => !open && setRejectingActivation(null)}>
        <DialogContent className="bg-card border-border text-white sm:max-w-md rounded-3xl p-6 sm:p-8">
          <DialogHeader>
            <DialogTitle className="text-xl font-black italic uppercase tracking-tight text-white flex items-center gap-2">
              <ShieldAlert className="size-6 text-red-400" />
              Reject Activation Request
            </DialogTitle>
            <DialogDescription className="text-white/60 text-xs mt-2 leading-relaxed">
              The user's account will remain inactive. Provide an audit note explaining the rejection so the user can review and resubmit valid proof.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 my-4">
            <Label className="text-[10px] font-black uppercase tracking-widest text-white/60">Audit Note / Explanation</Label>
            <textarea
              value={rejectionReasonInput}
              onChange={(e) => setRejectionReasonInput(e.target.value)}
              placeholder="Your activation payment could not be verified. Please review the payment details and submit valid proof."
              className="w-full bg-background border border-border p-3 rounded-xl text-xs text-white focus:outline-none focus:ring-1 focus:ring-primary/40 h-24 font-medium"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button variant="ghost" onClick={() => setRejectingActivation(null)} className="rounded-xl text-white/60 hover:text-white cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleConfirmRejectActivation} className="bg-red-600 hover:bg-red-500 text-white font-black uppercase text-xs tracking-wider rounded-xl cursor-pointer">
              Reject Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deactivate User Confirmation Dialog */}
      <Dialog open={Boolean(deactivatingUser)} onOpenChange={(open) => !open && setDeactivatingUser(null)}>
        <DialogContent className="bg-card border-border text-white sm:max-w-md rounded-3xl p-6 sm:p-8">
          <DialogHeader>
            <DialogTitle className="text-xl font-black italic uppercase tracking-tight text-white flex items-center gap-2">
              <ShieldAlert className="size-6 text-amber-400" />
              Deactivate account?
            </DialogTitle>
            <DialogDescription className="text-white/60 text-xs mt-2 leading-relaxed">
              This will change the user's account status to inactive. Existing account data (profile, history, deposits, investments, and activation history) will remain safe.
            </DialogDescription>
          </DialogHeader>
          {deactivatingUser && (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 my-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Client</span>
                <span className="font-bold text-white">{deactivatingUser.displayName || 'User'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Email</span>
                <span className="font-mono text-white/80">{deactivatingUser.email}</span>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button variant="ghost" onClick={() => setDeactivatingUser(null)} className="rounded-xl text-white/60 hover:text-white cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleConfirmDeactivateUser} className="bg-amber-600 hover:bg-amber-500 text-white font-black uppercase text-xs tracking-wider rounded-xl cursor-pointer">
              Deactivate Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Permanent Delete User Account Confirmation Dialog */}
      <Dialog open={Boolean(deletingUser)} onOpenChange={(open) => { if (!open && !isDeletingUser) setDeletingUser(null); }}>
        <DialogContent className="bg-card border-red-500/30 text-white sm:max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black italic uppercase tracking-tight text-white flex items-center gap-2.5">
              <AlertTriangle className="size-6 text-red-500 shrink-0" />
              Delete User Account Permanently?
            </DialogTitle>
            <DialogDescription className="text-white/65 text-xs mt-2 leading-relaxed">
              This action permanently deletes the user's Firebase Authentication credentials, revokes all active sessions, removes their Firestore profile, investments, transactions, activation requests, support chat history, and uploaded payment proof files.
            </DialogDescription>
          </DialogHeader>

          {deletingUser && (
            <div className="bg-background/90 border border-white/10 rounded-2xl p-4 my-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Client Name</span>
                <span className="font-bold text-white truncate">{deletingUser.displayName || 'User'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Email Address</span>
                <span className="font-mono text-white/90 truncate">{deletingUser.email || 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">User ID</span>
                <span className="font-mono text-[11px] text-white/60 truncate">{deletingUser.uid || deletingUser.id}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Wallet Balance</span>
                <span className="font-mono font-black text-amber-400">${(deletingUser.balance || 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-white/40 uppercase font-black tracking-widest text-[10px]">Account / Access</span>
                <span className="font-bold uppercase text-[11px] text-white/80">
                  {(deletingUser.accountStatus || 'active').toUpperCase()} · {(deletingUser.status || 'active').toUpperCase()}
                </span>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-[11px] text-red-200/90 leading-relaxed">
            This cannot be undone. Old login credentials will immediately stop working, while the email remains free if they choose to register a brand-new account later.
          </div>

          <DialogFooter className="gap-2 sm:gap-2 mt-4">
            <Button
              variant="ghost"
              disabled={isDeletingUser}
              onClick={() => setDeletingUser(null)}
              className="rounded-xl text-white/70 hover:text-white cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              disabled={isDeletingUser}
              onClick={handleConfirmDeleteUser}
              className="bg-red-600 hover:bg-red-500 text-white font-black uppercase text-xs tracking-wider rounded-xl cursor-pointer gap-2"
            >
              {isDeletingUser ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Deleting Account...
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  Permanently Delete Account
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activation Payment Proof Lightbox Modal */}
      {selectedActivationProof && (
        <ProofLightboxModal
          isOpen={Boolean(selectedActivationProof)}
          onClose={() => setSelectedActivationProof(null)}
          imageUrl={selectedActivationProof.paymentProof}
          title="Account Activation Payment Proof"
          userName={selectedActivationProof.userName}
          amount={selectedActivationProof.amount}
          currency={selectedActivationProof.currency}
          date={selectedActivationProof.submittedAt?.toDate ? format(selectedActivationProof.submittedAt.toDate(), 'MMM dd, yyyy HH:mm') : ''}
        />
      )}

      {/* Edit User Financials Modal (Balance, Total Earnings, Total Invested) */}
      <Dialog
        open={Boolean(editingFinancialUser)}
        onOpenChange={(open) => {
          if (!open && !isSavingFinancials) {
            setEditingFinancialUser(null);
            setFinancialError(null);
          }
        }}
      >
        <DialogContent className="bg-card border-primary/30 text-white sm:max-w-xl rounded-3xl p-5 sm:p-7 max-h-[90dvh] overflow-y-auto shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black italic uppercase tracking-tight text-white flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
                <SlidersHorizontal className="size-4" />
              </div>
              Edit User Financials
            </DialogTitle>
            <DialogDescription className="text-white/60 text-xs mt-1.5 leading-relaxed">
              Update Available Balance, Total Earnings, or Total Invested for{' '}
              <span className="text-white font-bold">{editingFinancialUser?.displayName || editingFinancialUser?.email || 'this user'}</span>. Changes sync immediately to their dashboard.
            </DialogDescription>
          </DialogHeader>

          {editingFinancialUser && (() => {
            const breakdown = getUserFinancialBreakdown(editingFinancialUser);
            const fieldsMeta: Array<{
              key: 'balance' | 'totalEarnings' | 'totalInvested';
              label: string;
              subtitle: string;
              currentVal: number;
              accentClass: string;
              icon: React.ReactNode;
            }> = [
              {
                key: 'balance',
                label: 'Available Balance',
                subtitle: 'Withdrawable & investable wallet balance',
                currentVal: breakdown.balance,
                accentClass: 'text-white',
                icon: <Wallet className="size-4 text-white/80" />,
              },
              {
                key: 'totalEarnings',
                label: 'Total Earnings',
                subtitle:
                  breakdown.activePlanCount > 0 || breakdown.referralEarnings > 0
                    ? `Includes ${formatUsd(breakdown.totalProfit)} plan profit + ${formatUsd(breakdown.referralEarnings)} referral + ${formatUsd(breakdown.unrealizedProfit)} active (${breakdown.activePlanCount})`
                    : 'Total returns & earnings displayed on user dashboard',
                currentVal: breakdown.totalEarnings,
                accentClass: 'text-emerald-400',
                icon: <TrendingUp className="size-4 text-emerald-400" />,
              },
              {
                key: 'totalInvested',
                label: 'Total Invested',
                subtitle: 'Cumulative capital allocated across investment plans',
                currentVal: breakdown.totalInvested,
                accentClass: 'text-primary',
                icon: <DollarSign className="size-4 text-primary" />,
              },
            ];

            const previews = {
              balance: resolveFieldPreview(breakdown.balance, financialModes.balance, financialInputs.balance),
              totalEarnings: resolveFieldPreview(breakdown.totalEarnings, financialModes.totalEarnings, financialInputs.totalEarnings),
              totalInvested: resolveFieldPreview(breakdown.totalInvested, financialModes.totalInvested, financialInputs.totalInvested),
            };

            const hasChanges =
              (previews.balance.valid && Math.abs(previews.balance.value - breakdown.balance) >= 0.005) ||
              (previews.totalEarnings.valid && Math.abs(previews.totalEarnings.value - breakdown.totalEarnings) >= 0.005) ||
              (previews.totalInvested.valid && Math.abs(previews.totalInvested.value - breakdown.totalInvested) >= 0.005);

            return (
              <form onSubmit={handleSaveUserFinancials} className="space-y-4 mt-2">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-background/80 border border-white/10 px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-black italic text-white truncate">{editingFinancialUser.displayName || 'User'}</p>
                    <p className="font-mono text-[11px] text-white/50 truncate">{editingFinancialUser.email}</p>
                  </div>
                  <Badge className="uppercase text-[9px] font-black px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/70 shrink-0">
                    {editingFinancialUser.accountStatus === 'inactive' ? 'Inactive' : 'Active'}
                  </Badge>
                </div>

                {fieldsMeta.map((field) => {
                  const mode = financialModes[field.key];
                  const rawVal = financialInputs[field.key];
                  const preview = previews[field.key];
                  const delta = roundUsd(preview.value - field.currentVal);
                  const isModified = preview.valid && Math.abs(delta) >= 0.005;

                  return (
                    <div
                      key={field.key}
                      className="rounded-2xl bg-background/70 border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="size-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                            {field.icon}
                          </div>
                          <div className="min-w-0">
                            <Label className="text-xs font-black uppercase tracking-wider text-white">
                              {field.label}
                            </Label>
                            <p className="text-[10px] text-white/45 leading-snug mt-0.5">{field.subtitle}</p>
                          </div>
                        </div>

                        <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleFieldModeSwitch(field.key, 'set', field.currentVal)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              mode === 'set'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            Set Exact
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFieldModeSwitch(field.key, 'adjust', field.currentVal)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              mode === 'adjust'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            Adjust +/-
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <div className="relative flex-1">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono font-black text-white/45">
                            {mode === 'adjust' ? '±$' : '$'}
                          </span>
                          <Input
                            type="number"
                            step="any"
                            placeholder={mode === 'set' ? field.currentVal.toFixed(2) : 'e.g. 250 or -100'}
                            value={rawVal}
                            onChange={(ev) => {
                              setFinancialInputs((prev) => ({ ...prev, [field.key]: ev.target.value }));
                              setFinancialError(null);
                            }}
                            className="bg-card border-white/15 h-11 pl-9 pr-3 rounded-xl font-mono tabular-nums text-sm font-bold text-white focus:border-primary"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {mode === 'adjust' ? (
                            [100, 500, 1000, -100].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  const currDelta = Number(financialInputs[field.key]) || 0;
                                  const nextDelta = roundUsd(currDelta + preset);
                                  setFinancialInputs((prev) => ({
                                    ...prev,
                                    [field.key]: String(nextDelta),
                                  }));
                                  setFinancialError(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono font-bold text-white/80 cursor-pointer transition-colors"
                              >
                                {preset > 0 ? `+$${preset}` : `-$${Math.abs(preset)}`}
                              </button>
                            ))
                          ) : (
                            <>
                              {[500, 1000, 5000].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => {
                                    setFinancialInputs((prev) => ({
                                      ...prev,
                                      [field.key]: preset.toFixed(2),
                                    }));
                                    setFinancialError(null);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono font-bold text-white/80 cursor-pointer transition-colors"
                                >
                                  ${preset.toLocaleString()}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => {
                                  setFinancialInputs((prev) => ({ ...prev, [field.key]: '0.00' }));
                                  setFinancialError(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-[10px] font-mono font-bold text-white/60 hover:text-red-300 cursor-pointer transition-colors"
                              >
                                $0
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                        <span className="text-white/45">
                          Current: <strong className={field.accentClass}>{formatUsd(field.currentVal)}</strong>
                        </span>
                        {!preview.valid ? (
                          <span className="text-red-400 font-bold">
                            {preview.value < 0 ? 'Result cannot be negative' : 'Enter a valid amount'}
                          </span>
                        ) : isModified ? (
                          <span className="flex items-center gap-1.5">
                            <span className="text-white/45">New:</span>
                            <strong className={delta > 0 ? 'text-emerald-400' : 'text-amber-400'}>
                              {formatUsd(preview.value)}
                            </strong>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${delta > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                              {delta > 0 ? `+${formatUsd(delta)}` : `-${formatUsd(Math.abs(delta))}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setFinancialInputs((prev) => ({
                                  ...prev,
                                  [field.key]: mode === 'set' ? field.currentVal.toFixed(2) : '',
                                }));
                                setFinancialError(null);
                              }}
                              className="text-[10px] text-white/45 hover:text-white underline ml-1 cursor-pointer"
                            >
                              Reset
                            </button>
                          </span>
                        ) : (
                          <span className="text-white/35">Unchanged</span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {financialError && (
                  <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300 flex items-center gap-2">
                    <AlertTriangle className="size-4 shrink-0 text-red-400" />
                    <span>{financialError}</span>
                  </div>
                )}

                <DialogFooter className="gap-2 sm:gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isSavingFinancials}
                    onClick={() => {
                      setEditingFinancialUser(null);
                      setFinancialError(null);
                    }}
                    className="rounded-xl text-white/70 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isSavingFinancials ||
                      !hasChanges ||
                      !previews.balance.valid ||
                      !previews.totalEarnings.valid ||
                      !previews.totalInvested.valid
                    }
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase text-xs tracking-wider rounded-xl cursor-pointer gap-2 px-5"
                  >
                    {isSavingFinancials ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Saving Changes...
                      </>
                    ) : (
                      <>
                        <Check className="size-4" />
                        Save Financials
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminChatManager({
  users,
  visitors,
}: {
  users: any[];
  visitors: VisitorRecord[];
}) {
  const [chats, setChats] = useState<any[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Quick Reply / Auto-Responder Configuration
  const [autoReplyConfig, setAutoReplyConfig] = useState<ChatAutoReplyConfig>(DEFAULT_CHAT_AUTO_REPLY);
  const [draftAutoReply, setDraftAutoReply] = useState<ChatAutoReplyConfig>(DEFAULT_CHAT_AUTO_REPLY);
  const [isQuickReplyModalOpen, setIsQuickReplyModalOpen] = useState(false);
  const [quickReplyUserSearch, setQuickReplyUserSearch] = useState('');
  const [savingAutoReply, setSavingAutoReply] = useState(false);
  const [, setClockTick] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Periodically refresh relative "Last active Xm ago" timestamps every 30s
  useEffect(() => {
    const t = setInterval(() => setClockTick((c) => c + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  // Listen to live chat list
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'chats'), orderBy('lastActive', 'desc')),
      (snap) => {
        setChats(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (e) => {
        console.warn('Chats list notice:', e.message || e);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Listen to Quick Reply Auto-Responder settings
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'chatAutoReply'),
      (snap) => {
        if (snap.exists()) {
          const merged = { ...DEFAULT_CHAT_AUTO_REPLY, ...(snap.data() as any) };
          setAutoReplyConfig(merged);
        }
      },
      (e) => console.warn('Auto-reply settings notice:', e.message || e)
    );
    return () => unsub();
  }, []);

  const selectedChat = useMemo(
    () => chats.find((c) => c.id === selectedChatId) || null,
    [chats, selectedChatId]
  );

  // Listen to messages of active chat and mark incoming user messages as seen by admin
  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      return;
    }

    const unsub = onSnapshot(
      query(collection(db, 'chats', selectedChatId, 'messages'), orderBy('createdAt', 'asc')),
      async (snap) => {
        const msgs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMessages(msgs);

        const unreadFromUser = msgs.filter(
          (m: any) => m.senderId !== 'admin' && m.readByAdmin !== true
        );
        if (unreadFromUser.length > 0) {
          try {
            const batch = writeBatch(db);
            unreadFromUser.forEach((m: any) => {
              batch.update(doc(db, 'chats', selectedChatId, 'messages', m.id), {
                readByAdmin: true,
                readByAdminAt: serverTimestamp(),
              });
            });
            batch.update(doc(db, 'chats', selectedChatId), { unreadByAdmin: false });
            await batch.commit();
          } catch (err) {
            console.warn('Mark admin read notice:', err);
          }
        }
      },
      (e) => console.warn('Chat messages notice:', e.message || e)
    );

    return () => unsub();
  }, [selectedChatId]);

  // Smoothly keep latest messages visible when switching threads or receiving messages
  useEffect(() => {
    if (messages.length > 0 && selectedChatId) {
      const timer = setTimeout(() => {
        scrollRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [messages.length, selectedChatId]);

  // Compute freshest user activity & online state combining chat presence + live visitor tracking
  const getUserPresence = (chat: any) => {
    const uid = chat?.userId || chat?.id;
    const matchingVisitors = visitors.filter((v) => v.userId && v.userId === uid);

    let freshestVisitorDate: Date | null = null;
    let visitorOnline = false;
    let currentPage: string | undefined;

    for (const v of matchingVisitors) {
      const d = toDateSafe(v.lastSeen);
      if (d && (!freshestVisitorDate || d.getTime() > freshestVisitorDate.getTime())) {
        freshestVisitorDate = d;
        visitorOnline = Boolean(v.isOnline);
        currentPage = v.currentPage;
      }
    }

    const chatLastActive = toDateSafe(chat?.userLastActive) || toDateSafe(chat?.lastActive);
    let freshestDate: Date | null = chatLastActive;
    let explicitOnline = Boolean(chat?.userOnline);

    if (
      freshestVisitorDate &&
      (!freshestDate || freshestVisitorDate.getTime() > freshestDate.getTime())
    ) {
      freshestDate = freshestVisitorDate;
      explicitOnline = visitorOnline || explicitOnline;
    }

    const formatted = formatLastActive(freshestDate, explicitOnline);
    return {
      ...formatted,
      inChat: Boolean(chat?.userOnline),
      currentPage,
    };
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !selectedChat || sending) return;

    setInput('');
    setSending(true);

    try {
      await addDoc(collection(db, 'chats', selectedChat.id, 'messages'), {
        text: trimmed,
        senderId: 'admin',
        senderName: 'Admin Support',
        isAutoReply: false,
        readByUser: false,
        readAt: null,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'chats', selectedChat.id), {
        lastMessage: trimmed,
        lastSenderId: 'admin',
        lastActive: serverTimestamp(),
        lastManualAdminReplyAt: serverTimestamp(),
        unreadByAdmin: false,
        unreadByUser: true,
      });

      setTimeout(() => {
        scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 60);
    } catch {
      toast.error('Failed to send reply');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleToggleAutoReplyMaster = async () => {
    const nextEnabled = !autoReplyConfig.enabled;
    const payload: ChatAutoReplyConfig = {
      ...autoReplyConfig,
      enabled: nextEnabled,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser?.email || 'admin',
    };
    try {
      await setDoc(doc(db, 'settings', 'chatAutoReply'), payload, { merge: true });
      toast.success(
        nextEnabled
          ? `Quick Reply enabled (${autoReplyConfig.targetMode === 'all' ? 'All Users' : `${autoReplyConfig.selectedUserIds.length} Selected Users`})`
          : 'Auto Quick Reply paused'
      );
    } catch {
      toast.error('Could not update Quick Reply status');
    }
  };

  const handleOpenQuickReplyConfig = () => {
    setDraftAutoReply({
      ...DEFAULT_CHAT_AUTO_REPLY,
      ...autoReplyConfig,
      selectedUserIds: Array.isArray(autoReplyConfig.selectedUserIds)
        ? [...autoReplyConfig.selectedUserIds]
        : [],
    });
    setQuickReplyUserSearch('');
    setIsQuickReplyModalOpen(true);
  };

  const handleSaveQuickReplyConfig = async () => {
    if (!draftAutoReply.message.trim()) {
      toast.error('Please enter a custom quick reply message.');
      return;
    }
    if (
      draftAutoReply.enabled &&
      draftAutoReply.targetMode === 'selected' &&
      draftAutoReply.selectedUserIds.length === 0
    ) {
      toast.error('Select at least one user, or switch target to All Users.');
      return;
    }

    setSavingAutoReply(true);
    try {
      await setDoc(
        doc(db, 'settings', 'chatAutoReply'),
        {
          enabled: draftAutoReply.enabled,
          message: draftAutoReply.message.trim(),
          targetMode: draftAutoReply.targetMode,
          selectedUserIds: draftAutoReply.selectedUserIds,
          cooldownMinutes: Number(draftAutoReply.cooldownMinutes ?? 5),
          updatedAt: serverTimestamp(),
          updatedBy: auth.currentUser?.email || 'admin',
        },
        { merge: true }
      );
      toast.success('Quick Reply settings saved!');
      setIsQuickReplyModalOpen(false);
    } catch {
      toast.error('Failed to save Quick Reply settings');
    } finally {
      setSavingAutoReply(false);
    }
  };

  const handleToggleUserForQuickReply = async (targetUid: string) => {
    if (autoReplyConfig.enabled && autoReplyConfig.targetMode === 'all') {
      toast.info('Quick Reply is active for All Users. Adjust user targeting here.');
      handleOpenQuickReplyConfig();
      return;
    }

    const currentIds = Array.isArray(autoReplyConfig.selectedUserIds)
      ? autoReplyConfig.selectedUserIds
      : [];

    const nextIds = currentIds.includes(targetUid)
      ? currentIds.filter((id) => id !== targetUid)
      : [...currentIds, targetUid];

    try {
      await setDoc(
        doc(db, 'settings', 'chatAutoReply'),
        {
          ...autoReplyConfig,
          enabled: nextIds.length > 0 ? true : autoReplyConfig.enabled,
          targetMode: 'selected',
          selectedUserIds: nextIds,
          updatedAt: serverTimestamp(),
          updatedBy: auth.currentUser?.email || 'admin',
        },
        { merge: true }
      );
      const isNowTargeted = nextIds.includes(targetUid);
      toast.success(
        isNowTargeted
          ? 'Auto Quick Reply enabled for this user'
          : 'Auto Quick Reply removed for this user'
      );
    } catch {
      toast.error('Failed to update user Quick Reply setting');
    }
  };

  const filteredChats = useMemo(() => {
    const term = chatSearch.trim().toLowerCase();
    if (!term) return chats;
    return chats.filter(
      (c) =>
        String(c.userName || '')
          .toLowerCase()
          .includes(term) ||
        String(c.userEmail || '')
          .toLowerCase()
          .includes(term)
    );
  }, [chats, chatSearch]);

  const nonAdminUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          String(u.role || '').toLowerCase() !== 'admin' &&
          String(u.email || '').toLowerCase() !== 'goldbrickexchange31@gmail.com'
      ),
    [users]
  );

  const filteredQuickReplyUsers = useMemo(() => {
    const term = quickReplyUserSearch.trim().toLowerCase();
    if (!term) return nonAdminUsers;
    return nonAdminUsers.filter(
      (u) =>
        String(u.displayName || '')
          .toLowerCase()
          .includes(term) ||
        String(u.email || '')
          .toLowerCase()
          .includes(term)
    );
  }, [nonAdminUsers, quickReplyUserSearch]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-300 gap-4">
        <div className="size-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-[10px] font-black uppercase tracking-[0.3em]">
          Connecting to Support Desk...
        </span>
      </div>
    );
  }

  const activePresence = selectedChat ? getUserPresence(selectedChat) : null;
  const activeUserHasQuickReply = selectedChat
    ? isUserEligibleForAutoReply(autoReplyConfig, selectedChat.id)
    : false;

  return (
    <div className="flex flex-col md:grid md:grid-cols-3 gap-0 md:gap-6 flex-1 min-h-0 h-full">
      {/* Conversations List Pane (Full Screen on Mobile when no chat selected) */}
      <Card
        className={`bg-card border-border md:col-span-1 overflow-hidden flex-col rounded-none sm:rounded-[2rem] shadow-md border-0 sm:border h-full min-h-0 ${
          selectedChat ? 'hidden md:flex' : 'flex flex-1'
        }`}
      >
        <CardHeader className="border-b border-border bg-white/5 p-3.5 sm:p-5 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-[11px] font-black tracking-widest uppercase flex items-center gap-2 text-white">
              <MessageSquare className="size-4 text-primary shrink-0" />
              <span>User Chats</span>
              {chats.filter((c) => c.unreadByAdmin).length > 0 && (
                <Badge className="bg-primary text-primary-foreground text-[9px] font-black px-1.5 py-0 rounded-full">
                  {chats.filter((c) => c.unreadByAdmin).length}
                </Badge>
              )}
            </CardTitle>

            {/* Quick Reply Master Control Pill + Settings */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleAutoReplyMaster}
                className={`h-8 px-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all cursor-pointer ${
                  autoReplyConfig.enabled
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35 hover:bg-emerald-500/25'
                    : 'bg-white/5 text-white/50 border-white/10 hover:text-white hover:bg-white/10'
                }`}
                title="Toggle Auto Quick Reply ON/OFF"
              >
                <Zap className={`size-3 ${autoReplyConfig.enabled ? 'fill-emerald-400' : ''}`} />
                <span>Quick Reply: {autoReplyConfig.enabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenQuickReplyConfig}
                className="size-8 rounded-xl bg-white/5 border border-border text-white/70 hover:text-primary hover:border-primary/40 flex items-center justify-center transition-colors cursor-pointer"
                title="Configure Quick Reply Prompt & Target Users"
              >
                <SlidersHorizontal className="size-3.5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-white/40" />
            <Input
              placeholder="Search user conversations..."
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              className="h-9 pl-9 bg-background border-border rounded-xl text-xs text-white placeholder:text-white/35"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0 flex-1 min-h-0 overflow-y-auto no-scrollbar">
          <div className="divide-y divide-border">
            {filteredChats.map((chat) => {
              const presence = getUserPresence(chat);
              const isSelected = selectedChatId === chat.id;
              const isAutoTarget = isUserEligibleForAutoReply(autoReplyConfig, chat.id);
              const lastIsAdmin = chat.lastSenderId === 'admin';
              const lastReadByUser = lastIsAdmin && !chat.unreadByUser;

              return (
                <div
                  key={chat.id}
                  onClick={() => {
                    setSelectedChatId(chat.id);
                    if (chat.unreadByAdmin) {
                      updateDoc(doc(db, 'chats', chat.id), { unreadByAdmin: false }).catch(() => {});
                    }
                  }}
                  className={`p-4 cursor-pointer hover:bg-white/5 transition-all border-l-4 ${
                    isSelected ? 'bg-white/5 border-primary' : 'border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative size-10 rounded-xl bg-primary/15 border border-primary/25 text-primary flex items-center justify-center font-black italic text-sm shrink-0">
                      {chat.userName?.[0]?.toUpperCase() || 'U'}
                      {presence.isOnline && (
                        <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-green-500 ring-2 ring-card" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <div className="font-black text-sm text-white italic tracking-tight truncate">
                          {chat.userName || 'Investor'}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isAutoTarget && (
                            <span
                              className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                              title="Auto Quick Reply active for this user"
                            >
                              Auto
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-mono ${
                              presence.isOnline ? 'text-green-400 font-bold' : 'text-white/40'
                            }`}
                          >
                            {presence.shortLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-[11px] text-slate-400 truncate font-medium">
                          {lastIsAdmin &&
                            (lastReadByUser ? (
                              <CheckCheck className="size-3.5 text-sky-400 shrink-0" />
                            ) : (
                              <Check className="size-3.5 text-white/40 shrink-0" />
                            ))}
                          <span className="truncate">{chat.lastMessage || 'No messages yet'}</span>
                        </div>
                        {chat.unreadByAdmin && (
                          <span className="size-2.5 rounded-full bg-primary animate-pulse shrink-0" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredChats.length === 0 && (
              <div className="py-16 px-6 text-center text-white/30 italic uppercase font-black text-[10px] tracking-widest">
                No conversations match your filter
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Active Conversation Pane (Full-Screen Mobile Optimized) */}
      <Card
        className={`bg-card border-border md:col-span-2 overflow-hidden flex-col rounded-none sm:rounded-[2rem] shadow-md border-0 sm:border relative h-full min-h-0 ${
          selectedChat ? 'flex flex-1' : 'hidden md:flex'
        }`}
      >
        {selectedChat && activePresence ? (
          <>
            {/* Conversation Header with Live Last-Active Indicator & Quick Reply Control */}
            <CardHeader className="border-b border-border bg-white/5 flex flex-row items-center justify-between gap-2 px-3.5 py-3 sm:px-5 sm:py-4 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="md:hidden size-9 rounded-xl bg-white/5 border border-border text-white/80 hover:text-white shrink-0 cursor-pointer"
                  onClick={() => setSelectedChatId(null)}
                  aria-label="Back to chats"
                >
                  <ChevronRight className="rotate-180 size-5" />
                </Button>

                <div className="relative size-10 sm:size-11 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black italic text-base shrink-0">
                  {selectedChat.userName?.substring(0, 1)?.toUpperCase() || 'U'}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-card ${
                      activePresence.isOnline ? 'bg-green-500 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                </div>

                <div className="min-w-0">
                  <div className="font-black text-white uppercase italic tracking-tight text-sm sm:text-base leading-tight truncate">
                    {selectedChat.userName || 'Investor'}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold ${
                        activePresence.isOnline ? 'text-green-400' : 'text-amber-300/80'
                      }`}
                    >
                      {activePresence.isOnline ? (
                        <span className="size-1.5 rounded-full bg-green-400 animate-pulse" />
                      ) : (
                        <Clock className="size-3" />
                      )}
                      <span>
                        {activePresence.isOnline && activePresence.inChat
                          ? 'Online in Chat'
                          : activePresence.label}
                      </span>
                    </span>
                    {selectedChat.userEmail && (
                      <span className="hidden sm:inline text-[10px] text-white/40 font-mono truncate">
                        • {selectedChat.userEmail}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleUserForQuickReply(selectedChat.id)}
                  className={`h-8 px-2.5 rounded-xl text-[9px] sm:text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all cursor-pointer ${
                    activeUserHasQuickReply
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35 hover:bg-emerald-500/25'
                      : 'bg-white/5 text-white/50 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                  title={
                    activeUserHasQuickReply
                      ? 'Auto Quick Reply active for this user (tap to adjust)'
                      : 'Enable Auto Quick Reply for this user'
                  }
                >
                  <Zap className={`size-3 ${activeUserHasQuickReply ? 'fill-emerald-400' : ''}`} />
                  <span className="hidden sm:inline">
                    {activeUserHasQuickReply ? 'Quick Reply ON' : 'Auto Reply'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenQuickReplyConfig}
                  className="size-8 rounded-xl bg-white/5 border border-border text-white/70 hover:text-primary flex items-center justify-center cursor-pointer"
                  title="Quick Reply Settings & Custom Prompt"
                >
                  <SlidersHorizontal className="size-3.5" />
                </button>
              </div>
            </CardHeader>

            {/* Scrollable Messages Feed */}
            <CardContent className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 sm:p-6 space-y-3.5 no-scrollbar bg-black/20 scroll-smooth">
              {messages.map((m, i) => {
                const isAdminMsg = m.senderId === 'admin';
                const msgDate = toDateSafe(m.createdAt);
                const readAtDate = toDateSafe(m.readAt);
                const isSeen = isAdminMsg && m.readByUser === true;

                return (
                  <div
                    key={m.id || i}
                    className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] px-4 py-3 rounded-2xl text-sm sm:text-[15px] shadow-sm ${
                        isAdminMsg
                          ? 'bg-primary text-primary-foreground font-semibold rounded-tr-sm'
                          : 'bg-background text-white/95 border border-border rounded-tl-sm font-normal'
                      }`}
                    >
                      {isAdminMsg && m.isAutoReply && (
                        <div className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider bg-black/20 text-primary-foreground/90 px-2 py-0.5 rounded-full mb-1.5">
                          <Zap className="size-2.5" />
                          Auto Quick Reply
                        </div>
                      )}
                      <p className="leading-relaxed whitespace-pre-wrap break-words">{m.text}</p>
                      <div
                        className={`flex items-center justify-end gap-1.5 text-[10px] mt-1.5 font-mono ${
                          isAdminMsg ? 'text-primary-foreground/75' : 'text-white/40'
                        }`}
                      >
                        <span>{msgDate ? format(msgDate, 'HH:mm') : '...'}</span>
                        {isAdminMsg &&
                          (isSeen ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/25 text-sky-300 font-sans font-bold text-[9px]"
                              title={
                                readAtDate
                                  ? `Viewed by user at ${format(readAtDate, 'HH:mm')}`
                                  : 'Viewed by user'
                              }
                            >
                              <CheckCheck className="size-3.5" />
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center text-primary-foreground/65"
                              title="Delivered (not yet viewed by user)"
                            >
                              <Check className="size-3.5" />
                            </span>
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={scrollRef} />
            </CardContent>

            {/* Sticky Bottom Composer */}
            <div className="p-3 sm:p-4 border-t border-border bg-card shrink-0">
              <form onSubmit={handleSend} className="flex items-center gap-2 sm:gap-3">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => {
                    const promptText = autoReplyConfig.message?.trim() || QUICK_REPLY_PRESETS[0].text;
                    setInput(promptText);
                  }}
                  title="Insert saved Quick Reply prompt into message box"
                  className="size-11 sm:size-12 rounded-xl border-border bg-white/5 text-amber-400 hover:bg-amber-500/15 hover:text-amber-300 shrink-0 cursor-pointer"
                >
                  <Zap className="size-4 sm:size-5" />
                </Button>
                <Input
                  placeholder="Type your reply..."
                  className="bg-background border-border h-11 sm:h-12 text-sm sm:text-base rounded-xl px-4 focus:border-primary font-medium text-white placeholder:text-white/30 shadow-sm flex-1"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <Button
                  type="submit"
                  disabled={!input.trim() || sending}
                  size="icon"
                  className="size-11 sm:size-12 rounded-xl shrink-0 bg-primary text-primary-foreground font-black shadow-lg shadow-primary/20 hover:scale-105 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Send className="size-4 sm:size-5" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-4 p-8 text-center">
            <MessageSquare className="size-14 opacity-15 text-primary" />
            <div className="font-black text-xs uppercase tracking-[0.3em] italic text-white/50">
              Select a user chat to reply
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenQuickReplyConfig}
              className="rounded-xl border-primary/30 text-primary hover:bg-primary/10 text-xs font-black uppercase tracking-wider gap-2 cursor-pointer"
            >
              <Zap className="size-4" />
              Configure Auto Quick Reply
            </Button>
          </div>
        )}
      </Card>

      {/* Quick Reply / Auto-Responder Configuration Modal */}
      <Dialog open={isQuickReplyModalOpen} onOpenChange={setIsQuickReplyModalOpen}>
        <DialogContent className="bg-card border-primary/30 text-white sm:max-w-xl rounded-3xl p-5 sm:p-7 max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl font-black italic uppercase tracking-tight text-white flex items-center gap-2">
              <Zap className="size-5 text-primary shrink-0" />
              Automated Quick Reply Settings
            </DialogTitle>
            <DialogDescription className="text-xs text-white/60 leading-relaxed">
              Automatically send a professional acknowledgment when users message support—with your custom prompt and user targeting.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Master Enable / Disable Toggle */}
            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-background/80 border border-border">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-white">
                  Auto Quick Reply Status
                </p>
                <p className="text-[11px] text-white/50 mt-0.5">
                  {draftAutoReply.enabled
                    ? 'Active: Matching users automatically receive this reply.'
                    : 'Paused: No automatic replies are sent.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraftAutoReply((prev) => ({ ...prev, enabled: !prev.enabled }))
                }
                className={`h-10 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                  draftAutoReply.enabled
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'bg-white/10 text-white/60 hover:text-white'
                }`}
              >
                {draftAutoReply.enabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Quick Template Presets */}
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                Professional Templates (Tap to Fill)
              </Label>
              <div className="flex flex-wrap gap-2">
                {QUICK_REPLY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraftAutoReply((prev) => ({ ...prev, message: preset.text }))
                    }
                    className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl bg-white/5 border border-border text-primary hover:bg-primary/15 transition-colors cursor-pointer"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Prompt Textarea */}
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                Custom Quick Reply Prompt
              </Label>
              <textarea
                rows={4}
                value={draftAutoReply.message}
                onChange={(e) =>
                  setDraftAutoReply((prev) => ({ ...prev, message: e.target.value }))
                }
                placeholder="Enter the automatic reply message users will receive..."
                className="w-full rounded-2xl bg-background border border-border p-3.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            </div>

            {/* Anti-Spam Cooldown */}
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                Frequency / Anti-Spam Cooldown
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Every Message', value: 0 },
                  { label: '5 Mins (Std)', value: 5 },
                  { label: '15 Mins', value: 15 },
                  { label: '1 Hour', value: 60 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraftAutoReply((prev) => ({ ...prev, cooldownMinutes: opt.value }))
                    }
                    className={`h-9 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                      draftAutoReply.cooldownMinutes === opt.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-white/60 border-border hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Users Mode */}
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-white/50">
                Apply Quick Reply To
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraftAutoReply((prev) => ({ ...prev, targetMode: 'all' }))
                  }
                  className={`h-11 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
                    draftAutoReply.targetMode === 'all'
                      ? 'bg-primary text-primary-foreground border-primary shadow-md'
                      : 'bg-background text-white/60 border-border hover:text-white'
                  }`}
                >
                  All Users
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftAutoReply((prev) => ({ ...prev, targetMode: 'selected' }))
                  }
                  className={`h-11 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
                    draftAutoReply.targetMode === 'selected'
                      ? 'bg-primary text-primary-foreground border-primary shadow-md'
                      : 'bg-background text-white/60 border-border hover:text-white'
                  }`}
                >
                  Selected Users ({draftAutoReply.selectedUserIds.length})
                </button>
              </div>

              {draftAutoReply.targetMode === 'selected' && (
                <div className="rounded-2xl bg-background/80 border border-border p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-white/40" />
                      <Input
                        placeholder="Filter users by name or email..."
                        value={quickReplyUserSearch}
                        onChange={(e) => setQuickReplyUserSearch(e.target.value)}
                        className="h-9 pl-8 bg-card border-border text-xs text-white rounded-xl"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDraftAutoReply((prev) => ({
                          ...prev,
                          selectedUserIds: nonAdminUsers.map((u) => u.uid || u.id),
                        }))
                      }
                      className="h-9 text-[10px] font-black uppercase text-primary cursor-pointer"
                    >
                      All
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDraftAutoReply((prev) => ({ ...prev, selectedUserIds: [] }))
                      }
                      className="h-9 text-[10px] font-black uppercase text-white/50 cursor-pointer"
                    >
                      Clear
                    </Button>
                  </div>

                  <div className="max-h-48 overflow-y-auto divide-y divide-border/60 pr-1">
                    {filteredQuickReplyUsers.map((u) => {
                      const uid = u.uid || u.id;
                      const checked = draftAutoReply.selectedUserIds.includes(uid);
                      return (
                        <label
                          key={uid}
                          className="flex items-center justify-between gap-3 py-2.5 px-2 rounded-lg hover:bg-white/5 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {u.displayName || 'Investor'}
                            </p>
                            <p className="text-[10px] font-mono text-white/45 truncate">
                              {u.email}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setDraftAutoReply((prev) => ({
                                ...prev,
                                selectedUserIds: checked
                                  ? prev.selectedUserIds.filter((id) => id !== uid)
                                  : [...prev.selectedUserIds, uid],
                              }));
                            }}
                            className="size-4 accent-amber-500 rounded cursor-pointer shrink-0"
                          />
                        </label>
                      );
                    })}
                    {filteredQuickReplyUsers.length === 0 && (
                      <p className="py-6 text-center text-[11px] text-white/40">
                        No matching users found
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsQuickReplyModalOpen(false)}
              className="rounded-xl text-white/60 hover:text-white cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={savingAutoReply}
              onClick={handleSaveQuickReplyConfig}
              className="bg-primary text-primary-foreground font-black uppercase text-xs tracking-wider rounded-xl px-6 cursor-pointer gap-2"
            >
              {savingAutoReply ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="size-4" />
                  Save Quick Reply
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
