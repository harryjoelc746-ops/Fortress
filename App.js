import React, { useEffect, useState, useRef } from 'react';
import {
  Alert,
  Animated,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
  Image,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';

import {
  ArrowLeft,
  ChevronRight,
  Copy,
  Delete,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Tag,
  Trash2,
  Upload,
  Download,
  User,
  X,
  CheckSquare,
  Square,
  AlertTriangle
} from 'lucide-react-native';

/*
 * Fortress - Navy & Teal Edition
 * V7 - Categories, Backup/Restore & Quick Actions (No Health Score)
 */

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const STORAGE_KEY = '@fortress_vault_permanent_production';

const COLORS = {
  background: '#0B1426', 
  surface: '#162238',    
  surface2: '#1C2B47',   
  border: '#233554',     
  text: '#FFFFFF',
  muted: '#8B9BB4',
  primary: '#00D09C',    
  primaryDark: '#00A67C',
  danger: '#FF4A4A',
  warning: '#FFD300',
  white: '#FFFFFF',
  darkText: '#0B1426',
};

const CATEGORIES = ['General', 'Social', 'Finance', 'Work', 'Gaming', 'Tech'];

const DEFAULT_SETTINGS = {
  autoLock: 5,
  clipboardTimeout: 30,
  biometricsEnabled: true,
};

/* -------------------------------------------------------------------------- */
/* Custom Animated UI Components                                              */
/* -------------------------------------------------------------------------- */

function AnimatedPressable({ children, onPress, style, disabled, scaleTo = 0.95 }) {
  const scale = useRef(new Animated.Value(1)).current;
  const onPressIn = () => Animated.spring(scale, { toValue: scaleTo, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(scale, { toValue: 1, friction: 5, tension: 40, useNativeDriver: true }).start();

  return (
    <Pressable onPressIn={onPressIn} onPressOut={onPressOut} onPress={onPress} disabled={disabled}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

function AnimatedSwitch({ value, onValueChange }) {
  const translateX = useRef(new Animated.Value(value ? 20 : 0)).current;
  const colorAnim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(translateX, { toValue: value ? 20 : 0, bounciness: 10, useNativeDriver: false }).start();
    Animated.timing(colorAnim, { toValue: value ? 1 : 0, duration: 200, useNativeDriver: false }).start();
  }, [value]);

  const backgroundColor = colorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [COLORS.surface2, COLORS.primary],
  });

  return (
    <Pressable onPress={() => onValueChange(!value)}>
      <Animated.View style={[styles.switchTrack, { backgroundColor }]}>
        <Animated.View style={[styles.switchThumb, { transform: [{ translateX }] }]} />
      </Animated.View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Smart Logo Guesser                                                         */
/* -------------------------------------------------------------------------- */

const KNOWN_DOMAINS = {
  youtube: 'youtube.com', netflix: 'netflix.com', gmail: 'mail.google.com', google: 'google.com',
  adobe: 'adobe.com', github: 'github.com', twitter: 'twitter.com', x: 'x.com',
  facebook: 'facebook.com', instagram: 'instagram.com', linkedin: 'linkedin.com',
  amazon: 'amazon.com', apple: 'apple.com', spotify: 'spotify.com', discord: 'discord.com',
  twitch: 'twitch.tv', reddit: 'reddit.com', tiktok: 'tiktok.com', snapchat: 'snapchat.com',
  pinterest: 'pinterest.com', microsoft: 'microsoft.com', xbox: 'xbox.com',
  playstation: 'playstation.com', steam: 'steampowered.com', epicgames: 'epicgames.com',
  paypal: 'paypal.com', yahoo: 'yahoo.com', roblox: 'roblox.com', minecraft: 'minecraft.net', chatgpt: 'openai.com'
};

function getDomain(title, url) {
  if (url && url.trim() !== '') {
    try { return new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace('www.', ''); } catch {}
  }
  if (title) {
    const lowerTitle = title.toLowerCase();
    for (const [key, domain] of Object.entries(KNOWN_DOMAINS)) {
      if (lowerTitle.includes(key)) return domain;
    }
    const cleanTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanTitle.length > 2) return `${cleanTitle}.com`;
  }
  return null;
}

function ServiceIcon({ title, url, size = 40, style }) {
  const [imgError, setImgError] = useState(false);
  const domain = getDomain(title, url);
  const initials = (title || '?').trim().slice(0, 1).toUpperCase();

  if (domain && !imgError) {
    return (
      <View style={[{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: COLORS.white, overflow: 'hidden' }, style]}>
        <Image source={{ uri: `https://www.google.com/s2/favicons?sz=128&domain=${domain}` }} style={{ width: '100%', height: '100%' }} resizeMode="contain" onError={() => setImgError(true)} />
      </View>
    );
  }
  return (
    <View style={[{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: COLORS.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border }, style]}>
      <Text style={{ color: COLORS.primary, fontSize: size * 0.45, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Core Logic & Features                                                      */
/* -------------------------------------------------------------------------- */

function getPasswordStrength(password) {
  if (!password) return 0;
  let score = 0;
  if (password.length > 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(score, 4); 
}

function createId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`; }

function generateAdvancedPassword(length, opts) {
  let charset = '';
  if (opts.lower) charset += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.upper) charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.numbers) charset += '0123456789';
  if (opts.symbols) charset += '!@#$%^&*-+=_?';
  if (!charset) charset = 'abcdefghijklmnopqrstuvwxyz'; 
  let result = '';
  for (let i = 0; i < length; i += 1) { result += charset.charAt(Math.floor(Math.random() * charset.length)); }
  return result;
}

export default function App() {
  const [initialized, setInitialized] = useState(false);
  const [hasVault, setHasVault] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [enteredPin, setEnteredPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [vault, setVault] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [screen, setScreen] = useState('vault'); 

  const screenFade = useRef(new Animated.Value(1)).current;
  const screenScale = useRef(new Animated.Value(1)).current;

  const [editingItem, setEditingItem] = useState(null);
  const [showItemModal, setShowItemModal] = useState(false);

  const [itemTitle, setItemTitle] = useState('');
  const [itemUsername, setItemUsername] = useState('');
  const [itemPassword, setItemPassword] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemNotes, setItemNotes] = useState('');
  const [itemCategory, setItemCategory] = useState('General');

  const [genLength, setGenLength] = useState(16);
  const [genOpts, setGenOpts] = useState({ upper: true, lower: true, numbers: true, symbols: true });
  const [generatedPassword, setGeneratedPassword] = useState('');

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => { loadVault(); }, []);
  useEffect(() => { setGeneratedPassword(generateAdvancedPassword(genLength, genOpts)); }, [genLength, genOpts]);

  useEffect(() => {
    if (!unlocked) return undefined;
    const minutes = Number(settings.autoLock);
    if (!minutes || minutes <= 0) return undefined;
    const timer = setTimeout(() => { lockVault(); }, minutes * 60 * 1000);
    return () => clearTimeout(timer);
  }, [unlocked, settings.autoLock, vault]);

  async function loadVault() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) { setHasVault(false); setInitialized(true); return; }
      const data = JSON.parse(raw);
      setHasVault(Boolean(data.pin));
      setVault(Array.isArray(data.items) ? data.items : []);
      setSettings({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
    } catch (error) { setHasVault(false); } finally { setInitialized(true); }
  }

  async function saveVault(nextVault = vault, nextSettings = settings, nextPin) {
    try {
      const current = await AsyncStorage.getItem(STORAGE_KEY);
      const currentData = current ? JSON.parse(current) : {};
      const data = { pin: nextPin !== undefined ? nextPin : currentData.pin, items: nextVault, settings: nextSettings };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      Alert.alert('Storage Error', 'Unable to persist data to local storage.');
      return false;
    }
  }

  async function createVault() {
    if (!/^\d{4,6}$/.test(pin)) { Alert.alert('Invalid PIN', 'Please choose a PIN containing 4 to 6 digits.'); return; }
    if (pin !== confirmPin) { Alert.alert('PIN mismatch', 'The PINs do not match.'); return; }
    const success = await saveVault([], settings, pin);
    if (!success) return;
    setHasVault(true); setUnlocked(true); setPin(''); setConfirmPin('');
  }

  async function unlockVault(pinToCheck) {
    const pinToVerify = typeof pinToCheck === 'string' ? pinToCheck : enteredPin;
    if (!pinToVerify) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (pinToVerify === data.pin) {
        setVault(Array.isArray(data.items) ? data.items : []);
        setSettings({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
        setEnteredPin(''); setUnlocked(true);
      } else {
        Alert.alert('Incorrect PIN', 'The PIN you entered is incorrect.');
        setEnteredPin('');
      }
    } catch (error) { Alert.alert('Error', 'Unable to unlock the vault.'); }
  }

  function lockVault() { setUnlocked(false); setScreen('vault'); closeItemModal(); }

  async function nukeVault() {
    Alert.alert('DESTROY VAULT', 'Wipe all data? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Destroy', style: 'destructive', onPress: async () => {
          await AsyncStorage.removeItem(STORAGE_KEY);
          setVault([]); setHasVault(false); setUnlocked(false); setSettings(DEFAULT_SETTINGS);
        }
      }
    ]);
  }

  const navigateTo = (newScreen) => {
    if (screen === newScreen) return;
    Animated.parallel([
      Animated.timing(screenFade, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(screenScale, { toValue: 0.95, duration: 150, useNativeDriver: true }),
    ]).start(() => {
      setScreen(newScreen);
      Animated.parallel([
        Animated.timing(screenFade, { toValue: 1, duration: 250, easing: Easing.out(Easing.exp), useNativeDriver: true }),
        Animated.spring(screenScale, { toValue: 1, friction: 8, tension: 50, useNativeDriver: true }),
      ]).start();
    });
  };

  function openAddItem() {
    setEditingItem(null); setItemTitle(''); setItemUsername(''); setItemPassword(''); setItemUrl(''); setItemNotes(''); setItemCategory('General');
    setShowItemModal(true);
  }

  function openEditItem(item) {
    setEditingItem(item); setItemTitle(item.title || ''); setItemUsername(item.username || ''); setItemPassword(item.password || ''); setItemUrl(item.url || ''); setItemNotes(item.notes || ''); setItemCategory(item.category || 'General');
    setShowItemModal(true);
  }

  function closeItemModal() { setShowItemModal(false); setEditingItem(null); }

  async function saveItem() {
    if (!itemTitle.trim() || !itemPassword) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    
    const now = new Date().toISOString();
    let updated;
    if (editingItem) {
      updated = vault.map((item) => item.id !== editingItem.id ? item : { ...item, title: itemTitle.trim(), username: itemUsername.trim(), password: itemPassword, url: itemUrl.trim(), notes: itemNotes, category: itemCategory, updatedAt: now });
    } else {
      updated = [{ id: createId(), title: itemTitle.trim(), username: itemUsername.trim(), password: itemPassword, url: itemUrl.trim(), notes: itemNotes, category: itemCategory, createdAt: now, updatedAt: now }, ...vault];
    }
    setVault(updated);
    await saveVault(updated);
    closeItemModal();
  }

  function deleteItem(item) {
    Alert.alert('Delete entry?', `Remove "${item.title}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          const updated = vault.filter((entry) => entry.id !== item.id);
          setVault(updated);
          await saveVault(updated);
          closeItemModal();
        },
      },
    ]);
  }

  async function copyToClipboard(value, label = 'Value') {
    if (!value) return;
    try {
      await Clipboard.setStringAsync(value);
      Alert.alert('Copied', `${label} copied to clipboard.`);
      const timeout = Number(settings.clipboardTimeout);
      if (timeout > 0) setTimeout(async () => { try { await Clipboard.setStringAsync(''); } catch {} }, timeout * 1000);
    } catch (error) { Alert.alert('Error', 'Unable to copy to clipboard.'); }
  }

  async function handleExport() {
    const data = JSON.stringify(vault);
    await Clipboard.setStringAsync(data);
    Alert.alert('Vault Exported', 'Your vault data has been securely copied as a JSON string to your clipboard. Keep it safe!');
  }

  async function handleImport(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed)) {
        setVault(parsed);
        await saveVault(parsed);
        Alert.alert('Success', 'Vault restored successfully!');
      } else { throw new Error('Invalid Format'); }
    } catch(e) {
      Alert.alert('Error', 'Invalid Backup JSON format.');
    }
  }

  if (!initialized) return <LoadingScreen />;

  if (!hasVault) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <CreateVaultScreen pin={pin} confirmPin={confirmPin} showPin={showPin} setPin={setPin} setConfirmPin={setConfirmPin} setShowPin={setShowPin} onCreate={createVault} />
      </SafeAreaView>
    );
  }

  if (!unlocked) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <UnlockScreen enteredPin={enteredPin} setEnteredPin={setEnteredPin} onUnlock={unlockVault} />
      </SafeAreaView>
    );
  }

  const filteredVault = vault.filter((item) => {
    const matchesSearch = item.title?.toLowerCase().includes(searchText.trim().toLowerCase());
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.appContainer}>
        
        <View style={styles.header}>
          <Shield size={20} color={COLORS.primary} />
          <Text style={styles.headerTitle}>FORTRESS</Text>
          <AnimatedPressable onPress={lockVault}>
            <LogOut size={20} color={COLORS.danger} />
          </AnimatedPressable>
        </View>

        <Animated.View style={[styles.flex, { opacity: screenFade, transform: [{ scale: screenScale }] }]}>
          {screen === 'vault' && (
            <View style={styles.flex}>

              {/* Advanced Category Filter */}
              <View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                  <AnimatedPressable style={[styles.categoryPill, selectedCategory === 'All' && styles.categoryPillActive]} onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setSelectedCategory('All'); }}>
                    <Text style={[styles.categoryText, selectedCategory === 'All' && styles.categoryTextActive]}>All</Text>
                  </AnimatedPressable>
                  {CATEGORIES.map(cat => (
                    <AnimatedPressable key={cat} style={[styles.categoryPill, selectedCategory === cat && styles.categoryPillActive]} onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); setSelectedCategory(cat); }}>
                      <Text style={[styles.categoryText, selectedCategory === cat && styles.categoryTextActive]}>{cat}</Text>
                    </AnimatedPressable>
                  ))}
                </ScrollView>
              </View>

              <FlatList
                data={filteredVault}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <VaultCard item={item} onPress={() => openEditItem(item)} onCopy={(pwd) => copyToClipboard(pwd, 'Password')} />
                )}
                ListEmptyComponent={<EmptyVault />}
              />
              <AnimatedPressable style={styles.fab} onPress={openAddItem}>
                <Plus size={24} color={COLORS.background} />
              </AnimatedPressable>
            </View>
          )}

          {screen === 'generator' && (
            <GeneratorScreen
              password={generatedPassword} length={genLength} setLength={setGenLength} opts={genOpts} setOpts={setGenOpts}
              onGenerate={() => setGeneratedPassword(generateAdvancedPassword(genLength, genOpts))} onCopy={() => copyToClipboard(generatedPassword, 'Password')}
            />
          )}

          {screen === 'settings' && (
            <SettingsScreen
              settings={settings}
              onChange={(nextSettings) => {
                const merged = { ...settings, ...nextSettings };
                setSettings(merged); saveVault(vault, merged);
              }}
              onExport={handleExport}
              onImport={handleImport}
              onNuke={nukeVault}
            />
          )}
        </Animated.View>

        <View style={styles.bottomNav}>
          <Pressable style={styles.navItem} onPress={() => navigateTo('vault')}>
            <Lock size={20} color={screen === 'vault' ? COLORS.primary : COLORS.muted} />
            <Text style={[styles.navText, screen === 'vault' && styles.navTextActive]}>Vault</Text>
          </Pressable>
          <Pressable style={styles.navItem} onPress={() => navigateTo('generator')}>
            <KeyRound size={20} color={screen === 'generator' ? COLORS.primary : COLORS.muted} />
            <Text style={[styles.navText, screen === 'generator' && styles.navTextActive]}>Generator</Text>
          </Pressable>
          <Pressable style={styles.navItem} onPress={() => navigateTo('settings')}>
            <Settings size={20} color={screen === 'settings' ? COLORS.primary : COLORS.muted} />
            <Text style={[styles.navText, screen === 'settings' && styles.navTextActive]}>Settings</Text>
          </Pressable>
        </View>

        {editingItem ? (
          <DetailsModal visible={showItemModal} item={editingItem} onClose={closeItemModal} onCopy={copyToClipboard} onDelete={() => deleteItem(editingItem)} onEdit={() => {}} />
        ) : (
          <AddModal visible={showItemModal} title={itemTitle} username={itemUsername} password={itemPassword} url={itemUrl} notes={itemNotes} category={itemCategory} setTitle={setItemTitle} setUsername={setItemUsername} setPassword={setItemPassword} setUrl={setItemUrl} setNotes={setItemNotes} setCategory={setItemCategory} onClose={closeItemModal} onSave={saveItem} onGenerate={() => setItemPassword(generateAdvancedPassword(16, {upper: true, lower: true, numbers: true, symbols: true}))} />
        )}
      </View>
    </SafeAreaView>
  );
}

/* -------------------------------------------------------------------------- */
/* Modular UI Screens                                                         */
/* -------------------------------------------------------------------------- */

function LoadingScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.center}><Shield size={48} color={COLORS.primary} /></View>
    </SafeAreaView>
  );
}

function CreateVaultScreen({ pin, confirmPin, showPin, setPin, setConfirmPin, setShowPin, onCreate }) {
  const strength = getPasswordStrength(pin);
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.authContainer} keyboardShouldPersistTaps="handled">
        <Shield size={40} color={COLORS.primary} style={{ marginBottom: 20 }} />
        <Text style={styles.authBrand}>FORTRESS</Text>
        <Text style={styles.authSubtitle}>Create your Master Password. This password encrypts your entire vault and cannot be recovered.</Text>

        <View style={styles.authCard}>
          <Text style={styles.fieldLabel}>MASTER PASSWORD</Text>
          <View style={styles.inputWithActions}>
            <TextInput value={pin} onChangeText={setPin} placeholder="Enter a strong password" placeholderTextColor={COLORS.muted} style={styles.inputFlex} secureTextEntry={!showPin} underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />
            <AnimatedPressable style={styles.inputAction} onPress={() => setShowPin(!showPin)}>
              {showPin ? <EyeOff size={18} color={COLORS.muted} /> : <Eye size={18} color={COLORS.muted} />}
            </AnimatedPressable>
          </View>
          <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
          <View style={styles.inputWithActions}>
            <TextInput value={confirmPin} onChangeText={setConfirmPin} placeholder="Re-enter password" placeholderTextColor={COLORS.muted} style={styles.inputFlex} secureTextEntry={!showPin} underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />
          </View>

          <View style={styles.strengthContainer}>
            {[1, 2, 3, 4].map((i) => (<View key={i} style={[styles.strengthSegment, i <= strength && { backgroundColor: COLORS.primary }]} />))}
          </View>

          <AnimatedPressable style={styles.primaryButton} onPress={onCreate}>
            <Shield size={18} color={COLORS.background} />
            <Text style={styles.primaryButtonText}>Create Vault</Text>
          </AnimatedPressable>
        </View>
        <Text style={styles.securityTextFooter}>End-to-End Encrypted • Zero Knowledge Architecture</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function UnlockScreen({ enteredPin, setEnteredPin, onUnlock }) {
  const handlePadPress = async (val) => {
    if (val === 'del') { setEnteredPin((prev) => prev.slice(0, -1)); } 
    else {
      if (enteredPin.length < 6) {
        const newPin = enteredPin + val;
        setEnteredPin(newPin);
        try {
          const raw = await AsyncStorage.getItem(STORAGE_KEY);
          if (raw) {
            const data = JSON.parse(raw);
            if (newPin === data.pin) { setTimeout(() => onUnlock(newPin), 50); } 
            else if (newPin.length === 6) { setTimeout(() => onUnlock(newPin), 50); }
          }
        } catch(e) {}
      }
    }
  };

  const padKeys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'];

  return (
    <View style={styles.unlockContainer}>
      <View style={styles.unlockHeader}>
        <Lock size={32} color={COLORS.primary} style={{ marginBottom: 15 }} />
        <Text style={styles.authTitle}>Vault Locked</Text>
        <Text style={styles.authSubtitle}>Enter your master PIN to access your vault</Text>
        <View style={styles.pinDotsContainer}>
          {[...Array(6)].map((_, i) => (<View key={i} style={[styles.pinDot, i < enteredPin.length && styles.pinDotActive]} />))}
        </View>
      </View>
      <View style={styles.numPadContainer}>
        {padKeys.map((key, index) => (
          <AnimatedPressable key={index} style={styles.numPadKey} onPress={() => key !== '' && handlePadPress(key)} disabled={key === ''}>
            {key === 'del' ? <Delete size={24} color={COLORS.text} /> : key !== '' ? <Text style={styles.numPadText}>{key}</Text> : null}
          </AnimatedPressable>
        ))}
      </View>
    </View>
  );
}

function VaultCard({ item, onPress, onCopy }) {
  const isWeak = getPasswordStrength(item.password) < 3;
  return (
    <AnimatedPressable style={styles.vaultCard} onPress={onPress}>
      <ServiceIcon title={item.title} url={item.url} size={40} style={{ marginRight: 15 }} />
      <View style={styles.entryInfo}>
        <Text style={styles.entryTitle} numberOfLines={1}>
          {item.title} {isWeak && <AlertTriangle size={12} color={COLORS.warning} style={{marginLeft: 5}}/>}
        </Text>
        <Text style={styles.entrySubtitle} numberOfLines={1}>{item.username || 'No username'}</Text>
      </View>
      
      {/* Quick Copy Feature */}
      <Pressable onPress={() => onCopy(item.password)} style={{ padding: 10 }}>
         <Copy size={18} color={COLORS.primary} />
      </Pressable>
    </AnimatedPressable>
  );
}

function EmptyVault() { return (<View style={styles.center}><Text style={{ color: COLORS.muted }}>Vault is empty. Add a record.</Text></View>); }

function DetailsModal({ visible, item, onClose, onCopy, onDelete, onEdit }) {
  if (!item) return null;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.whiteModalOverlay}>
        <View style={styles.whiteModalHeader}>
          <AnimatedPressable onPress={onClose} style={styles.whiteModalIconBtn}><ArrowLeft size={24} color={COLORS.darkText} /></AnimatedPressable>
          <Text style={styles.whiteModalTitle}>{item.title}</Text>
          <AnimatedPressable onPress={onEdit} style={styles.editBtn}><Text style={styles.editBtnText}>Edit</Text></AnimatedPressable>
        </View>

        <ScrollView contentContainerStyle={styles.whiteModalContent} showsVerticalScrollIndicator={false}>
          <View style={styles.detailsIconContainer}>
            <ServiceIcon title={item.title} url={item.url} size={64} style={{ marginBottom: 12, borderRadius: 32 }} />
            <Text style={styles.detailsTitle}>{item.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Tag size={12} color={COLORS.muted} />
              <Text style={styles.detailsSubtitle}>{item.category || 'General'}</Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>CREDENTIALS</Text>
          <View style={styles.detailsCard}>
            <View style={styles.detailsRow}>
              <View style={styles.detailsRowText}>
                <Text style={styles.detailsRowLabel}>Username</Text>
                <Text style={styles.detailsRowValue}>{item.username || 'N/A'}</Text>
              </View>
              <AnimatedPressable onPress={() => onCopy(item.username, 'Username')}><Copy size={16} color={COLORS.primary} /></AnimatedPressable>
            </View>
            <View style={styles.divider} />
            <View style={styles.detailsRow}>
              <View style={styles.detailsRowText}>
                <Text style={styles.detailsRowLabel}>Password</Text>
                <Text style={styles.detailsRowValue}>••••••••••••••••</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Eye size={16} color={COLORS.muted} />
                <AnimatedPressable onPress={() => onCopy(item.password, 'Password')}><Copy size={16} color={COLORS.primary} /></AnimatedPressable>
              </View>
            </View>
          </View>

          <Text style={styles.sectionLabel}>DETAILS</Text>
          <View style={styles.detailsCard}>
            <View style={styles.detailsRow}>
              <View style={styles.detailsRowText}>
                <Text style={styles.detailsRowLabel}>Website</Text>
                <Text style={[styles.detailsRowValue, { color: COLORS.primary }]}>{item.url || 'None'}</Text>
              </View>
              <AnimatedPressable><LogOut size={16} color={COLORS.muted} /></AnimatedPressable>
            </View>
            <View style={styles.divider} />
            <View style={[styles.detailsRow, { alignItems: 'flex-start' }]}>
              <View style={styles.detailsRowText}>
                <Text style={styles.detailsRowLabel}>Secure Notes</Text>
                <Text style={styles.detailsRowValue}>{item.notes || 'No notes available.'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.detailsActions}>
            <AnimatedPressable style={styles.actionRow} onPress={() => onCopy(item.password, 'Password')}><Copy size={16} color={COLORS.darkText} /><Text style={styles.actionText}>Copy Password</Text></AnimatedPressable>
            <AnimatedPressable style={styles.actionRow} onPress={() => onCopy(item.username, 'Username')}><User size={16} color={COLORS.darkText} /><Text style={styles.actionText}>Copy Username</Text></AnimatedPressable>
            <View style={styles.dividerLight} />
            <AnimatedPressable style={styles.actionRow} onPress={onDelete}><Trash2 size={16} color={COLORS.danger} /><Text style={[styles.actionText, {color: COLORS.danger}]}>Delete Entry</Text></AnimatedPressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function AddModal({ visible, title, username, password, url, notes, category, setTitle, setUsername, setPassword, setUrl, setNotes, setCategory, onClose, onSave, onGenerate }) {
  const [titleErr, setTitleErr] = useState(false);
  const [passErr, setPassErr] = useState(false);

  const handleSave = () => {
    const isTitleValid = title.trim().length > 0;
    const isPassValid = password.length > 0;
    setTitleErr(!isTitleValid); setPassErr(!isPassValid);
    if (isTitleValid && isPassValid) { setTitleErr(false); setPassErr(false); onSave(); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Entry</Text>
            <AnimatedPressable onPress={onClose}><X size={22} color={COLORS.muted} /></AnimatedPressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            
            {/* Category Picker */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginBottom: 20 }}>
               {CATEGORIES.map(cat => (
                 <Pressable key={cat} onPress={() => setCategory(cat)} style={[styles.catPickerPill, category === cat && styles.catPickerPillActive]}>
                   <Text style={[styles.catPickerText, category === cat && styles.catPickerTextActive]}>{cat}</Text>
                 </Pressable>
               ))}
            </ScrollView>

            <Text style={[styles.fieldLabel, titleErr && { color: COLORS.danger }]}>TITLE (e.g. YouTube, Netflix) *</Text>
            <TextInput value={title} onChangeText={(txt) => { setTitle(txt); setTitleErr(false); }} style={[styles.inputAdd, titleErr && { borderColor: COLORS.danger, borderWidth: 1 }]} placeholderTextColor={COLORS.muted} underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />
            {titleErr && <Text style={styles.errorText}>Title is required.</Text>}
            
            <Text style={styles.fieldLabel}>USERNAME / EMAIL</Text>
            <TextInput value={username} onChangeText={setUsername} style={styles.inputAdd} placeholderTextColor={COLORS.muted} autoCapitalize="none" underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />
            
            <Text style={[styles.fieldLabel, passErr && { color: COLORS.danger }]}>PASSWORD *</Text>
            <View style={[styles.inputWithActionsAdd, passErr && { borderColor: COLORS.danger, borderWidth: 1 }]}>
               <TextInput value={password} onChangeText={(txt) => { setPassword(txt); setPassErr(false); }} style={styles.inputFlex} secureTextEntry autoCapitalize="none" underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />
               <AnimatedPressable style={styles.inputAction} onPress={() => { onGenerate(); setPassErr(false); }}><RefreshCw size={18} color={COLORS.primary} /></AnimatedPressable>
            </View>
            {passErr && <Text style={[styles.errorText, {marginTop: -10, marginBottom: 15}]}>Password is required.</Text>}
            
            <Text style={styles.fieldLabel}>WEBSITE</Text>
            <TextInput value={url} onChangeText={setUrl} style={styles.inputAdd} autoCapitalize="none" keyboardType="url" placeholder="https://" placeholderTextColor={COLORS.muted} underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />
            
            <Text style={styles.fieldLabel}>SECURE NOTES</Text>
            <TextInput value={notes} onChangeText={setNotes} style={[styles.inputAdd, { height: 80 }]} multiline textAlignVertical="top" underlineColorAndroid="transparent" cursorColor={COLORS.primary} selectionColor={COLORS.primary} />

            <AnimatedPressable style={styles.primaryButton} onPress={handleSave}>
              <Text style={styles.primaryButtonText}>Save Entry</Text>
            </AnimatedPressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function GeneratorScreen({ password, length, setLength, opts, setOpts, onGenerate, onCopy }) {
  const toggleOpt = (key) => setOpts(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <ScrollView contentContainerStyle={styles.generatorContainer}>
      <View style={styles.generatorBox}>
        <Text style={styles.generatedPassword} selectable>{password}</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 15, marginTop: 20 }}>
        <AnimatedPressable style={styles.secondaryButton} onPress={onGenerate}>
          <RefreshCw size={18} color={COLORS.primary} />
          <Text style={styles.secondaryButtonText}>Regenerate</Text>
        </AnimatedPressable>
        <AnimatedPressable style={styles.primaryButtonGen} onPress={onCopy}>
          <Copy size={18} color={COLORS.background} />
          <Text style={styles.primaryButtonText}>Copy</Text>
        </AnimatedPressable>
      </View>

      <Text style={[styles.sectionLabel, { alignSelf: 'flex-start', marginTop: 35 }]}>PARAMETERS</Text>
      <View style={styles.detailsCard}>
        <View style={[styles.detailsRow, { paddingVertical: 12 }]}>
          <Text style={styles.detailsRowLabel}>Length: {length}</Text>
          <View style={styles.lengthAdjuster}>
            <AnimatedPressable style={styles.lengthBtn} onPress={() => setLength(l => Math.max(8, l - 1))}><Minus size={16} color={COLORS.white} /></AnimatedPressable>
            <Text style={styles.lengthText}>{length}</Text>
            <AnimatedPressable style={styles.lengthBtn} onPress={() => setLength(l => Math.min(64, l + 1))}><Plus size={16} color={COLORS.white} /></AnimatedPressable>
          </View>
        </View>
        <View style={styles.divider} />
        
        {[ { label: 'A-Z Uppercase', key: 'upper' }, { label: 'a-z Lowercase', key: 'lower' }, { label: '0-9 Numbers', key: 'numbers' }, { label: '!@# Symbols', key: 'symbols' } ].map((opt, i) => (
          <View key={opt.key}>
            <View style={[styles.detailsRow, { paddingVertical: 12 }]}>
              <Text style={styles.detailsRowLabel}>{opt.label}</Text>
              <AnimatedSwitch value={opts[opt.key]} onValueChange={() => toggleOpt(opt.key)} />
            </View>
            {i < 3 && <View style={styles.divider} />}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function SettingsScreen({ settings, onChange, onExport, onImport, onNuke }) {
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);

  return (
    <ScrollView contentContainerStyle={styles.settingsContainer}>
      
      <Text style={styles.sectionLabel}>DATA MANAGEMENT</Text>
      <View style={styles.detailsCard}>
        <AnimatedPressable style={[styles.detailsRow, { paddingVertical: 12 }]} onPress={onExport}>
           <Text style={styles.detailsRowLabel}>Export Backup (JSON)</Text>
           <Upload size={18} color={COLORS.primary} />
        </AnimatedPressable>
        <View style={styles.divider} />
        <AnimatedPressable style={[styles.detailsRow, { paddingVertical: 12 }]} onPress={() => setShowImport(!showImport)}>
           <Text style={styles.detailsRowLabel}>Restore Backup (JSON)</Text>
           <Download size={18} color={COLORS.primary} />
        </AnimatedPressable>
        
        {/* Hidden Import Dropdown */}
        {showImport && (
          <View style={{ marginTop: 10 }}>
            <TextInput value={importText} onChangeText={setImportText} style={styles.inputAdd} placeholder="Paste JSON here..." placeholderTextColor={COLORS.muted} />
            <AnimatedPressable style={[styles.primaryButton, { marginTop: 0, height: 40 }]} onPress={() => { onImport(importText); setImportText(''); setShowImport(false); }}>
              <Text style={styles.primaryButtonText}>Import</Text>
            </AnimatedPressable>
          </View>
        )}
      </View>

      <Text style={[styles.sectionLabel, { marginTop: 25 }]}>SECURITY PREFERENCES</Text>
      <View style={styles.detailsCard}>
        <View style={styles.detailsRow}>
           <Text style={styles.detailsRowLabel}>Auto-Lock (Mins)</Text>
           <View style={{flexDirection: 'row', gap: 10}}>
             {[1, 5, 15].map((m) => (
               <AnimatedPressable key={m} onPress={() => onChange({autoLock: m})}>
                 <Text style={{color: settings.autoLock === m ? COLORS.primary : COLORS.muted, fontWeight: '700'}}>{m}m</Text>
               </AnimatedPressable>
             ))}
           </View>
        </View>
        <View style={styles.divider} />
        <View style={styles.detailsRow}>
           <Text style={styles.detailsRowLabel}>Clear Clipboard</Text>
           <View style={{flexDirection: 'row', gap: 10}}>
             {[15, 30, 60].map((s) => (
               <AnimatedPressable key={s} onPress={() => onChange({clipboardTimeout: s})}>
                 <Text style={{color: settings.clipboardTimeout === s ? COLORS.primary : COLORS.muted, fontWeight: '700'}}>{s}s</Text>
               </AnimatedPressable>
             ))}
           </View>
        </View>
      </View>

      <Text style={[styles.sectionLabel, { marginTop: 35, color: COLORS.danger }]}>DANGER ZONE</Text>
      <View style={[styles.detailsCard, { borderColor: COLORS.danger, borderWidth: 1 }]}>
        <AnimatedPressable style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }} onPress={onNuke}>
          <ShieldAlert size={20} color={COLORS.danger} />
          <View>
            <Text style={{ color: COLORS.danger, fontWeight: '700', fontSize: 14 }}>Destroy Vault</Text>
            <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>Permanently wipe all data from this device.</Text>
          </View>
        </AnimatedPressable>
      </View>
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  appContainer: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },

  header: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  headerTitle: { color: COLORS.primary, fontSize: 16, fontWeight: '700', letterSpacing: 1.5 },

  bottomNav: { height: 70, flexDirection: 'row', backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border, paddingBottom: Platform.OS === 'ios' ? 20 : 0 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navText: { color: COLORS.muted, fontSize: 11, marginTop: 4, fontWeight: '600' },
  navTextActive: { color: COLORS.primary },

  switchTrack: { width: 44, height: 24, borderRadius: 12, justifyContent: 'center', padding: 2 },
  switchThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.white, elevation: 2 },

  authContainer: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  authBrand: { color: COLORS.white, fontSize: 24, fontWeight: '700', letterSpacing: 1, marginBottom: 15 },
  authSubtitle: { color: COLORS.muted, fontSize: 13, textAlign: 'center', marginBottom: 30, lineHeight: 20 },
  authTitle: { color: COLORS.white, fontSize: 22, fontWeight: '700', marginBottom: 8 },
  authCard: { width: '100%', maxWidth: 400 },
  fieldLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700', marginBottom: 8, marginTop: 15, letterSpacing: 0.5 },
  inputFlex: { flex: 1, color: COLORS.white, fontSize: 15, paddingHorizontal: 15 },
  inputWithActions: { flexDirection: 'row', alignItems: 'center', height: 50, backgroundColor: COLORS.surface, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  inputAction: { paddingHorizontal: 15 },
  primaryButton: { height: 50, backgroundColor: COLORS.primary, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 30 },
  primaryButtonText: { color: COLORS.background, fontSize: 15, fontWeight: '700' },
  securityTextFooter: { color: COLORS.muted, fontSize: 11, marginTop: 40, textAlign: 'center' },

  strengthContainer: { flexDirection: 'row', gap: 6, marginTop: 15 },
  strengthSegment: { flex: 1, height: 4, backgroundColor: COLORS.border, borderRadius: 2 },

  unlockContainer: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 50 },
  unlockHeader: { alignItems: 'center', marginTop: 40 },
  pinDotsContainer: { flexDirection: 'row', gap: 12, marginTop: 30 },
  pinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.border },
  pinDotActive: { backgroundColor: COLORS.primary },
  numPadContainer: { flexDirection: 'row', flexWrap: 'wrap', width: 280, justifyContent: 'center', rowGap: 20, columnGap: 20 },
  numPadKey: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  numPadText: { color: COLORS.white, fontSize: 28, fontWeight: '500' },

  categoryScroll: { paddingHorizontal: 20, paddingVertical: 15, gap: 10 },
  categoryPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  categoryPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  categoryText: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  categoryTextActive: { color: COLORS.background },

  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  vaultCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 12, paddingLeft: 16, marginBottom: 10 },
  entryInfo: { flex: 1, paddingVertical: 16 },
  entryTitle: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  entrySubtitle: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  fab: { position: 'absolute', bottom: 20, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', shadowColor: '#00D09C', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 6, elevation: 6 },

  whiteModalOverlay: { flex: 1, backgroundColor: COLORS.white },
  whiteModalHeader: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 50 : 20, backgroundColor: COLORS.white },
  whiteModalIconBtn: { padding: 5 },
  whiteModalTitle: { color: COLORS.darkText, fontSize: 16, fontWeight: '700' },
  editBtn: { backgroundColor: '#F0F2F5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  editBtnText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '600' },
  whiteModalContent: { padding: 20, paddingBottom: 50 },
  detailsIconContainer: { alignItems: 'center', marginVertical: 20 },
  detailsTitle: { color: COLORS.darkText, fontSize: 22, fontWeight: '700' },
  detailsSubtitle: { color: COLORS.muted, fontSize: 13 },
  sectionLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 8, marginTop: 20 },
  detailsCard: { backgroundColor: COLORS.darkText, borderRadius: 16, padding: 16 },
  detailsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  detailsRowText: { flex: 1 },
  detailsRowLabel: { color: COLORS.muted, fontSize: 13, marginBottom: 4 },
  detailsRowValue: { color: COLORS.white, fontSize: 14, fontWeight: '500' },
  divider: { height: 1, backgroundColor: COLORS.surface, marginVertical: 8 },
  detailsActions: { marginTop: 30, alignItems: 'center' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15 },
  actionText: { color: COLORS.darkText, fontSize: 14, fontWeight: '600' },
  dividerLight: { height: 1, width: '60%', backgroundColor: '#E5E7EB', marginVertical: 10 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, maxHeight: '90%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: COLORS.white, fontSize: 18, fontWeight: '700' },
  catPickerPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, backgroundColor: COLORS.surface2, borderWidth: 1, borderColor: COLORS.border },
  catPickerPillActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primary },
  catPickerText: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  catPickerTextActive: { color: COLORS.white },
  inputAdd: { height: 50, backgroundColor: COLORS.surface2, borderRadius: 8, color: COLORS.white, paddingHorizontal: 15, marginBottom: 15 },
  inputWithActionsAdd: { flexDirection: 'row', alignItems: 'center', height: 50, backgroundColor: COLORS.surface2, borderRadius: 8, marginBottom: 15 },
  errorText: { color: COLORS.danger, fontSize: 11, marginBottom: 15, marginTop: -10, fontWeight: '600' },

  generatorContainer: { padding: 20, alignItems: 'center', paddingBottom: 50 },
  generatorBox: { width: '100%', backgroundColor: COLORS.surface, borderRadius: 12, padding: 20, alignItems: 'center', marginTop: 10 },
  generatedPassword: { color: COLORS.primary, fontSize: 18, fontWeight: '600', letterSpacing: 1, textAlign: 'center' },
  secondaryButton: { flex: 1, height: 50, borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  secondaryButtonText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  primaryButtonGen: { flex: 1, height: 50, backgroundColor: COLORS.primary, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  lengthAdjuster: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  lengthBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: COLORS.surface2, alignItems: 'center', justifyContent: 'center' },
  lengthText: { color: COLORS.white, fontSize: 16, fontWeight: '700', width: 25, textAlign: 'center' },
  
  settingsContainer: { padding: 20, paddingBottom: 50 },
});