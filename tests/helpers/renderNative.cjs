// React/i18next render harness. Native adapters inspect behaviour, not device layout.
// All services are isolated; fixtures never reach the API or a database.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const i18next = require('i18next');
const root = path.resolve(__dirname, '../..');
// The app's own pt-PT plural rule (src/i18n/plurals.ts), compiled once for the harness and the tests.
function loadTs(file) {
  const filename = path.join(root, file), m = new Module(filename, module);
  m.filename = filename; m.paths = Module._nodeModulePaths(path.dirname(filename));
  m._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
  return m.exports;
}
const { applyPortuguesePlurals } = loadTs('src/i18n/plurals.ts');

async function renderNative(source, exportName, props = {}, options = {}) {
  const resources = Object.fromEntries(['pt', 'en'].map(lang => [lang, Object.fromEntries(['games', 'library', 'common', 'matches', 'campaigns', 'friends', 'settings', 'auth', 'navigation', 'statistics', 'friendRankings'].map(ns => [ns,
    JSON.parse(fs.readFileSync(path.join(root, `src/i18n/locales/${lang}/${ns}.json`), 'utf8')),
  ]))]));
  const i18n = i18next.createInstance();
  await i18n.init({ lng: options.language || 'pt', resources, interpolation: { escapeValue: false } });
  applyPortuguesePlurals(i18n); // as in src/i18n: European Portuguese plurals («0 amigos»)
  const controls = [], lists = [], routes = [], calls = [], inputs = [], updates = [], datePickers = [], effects = [], nativeViews = [], switches = [], images = [], guards = [], redirects = [], reloadsOnReturn = [], cache = new Map();
  // States are named after their variable (`const [busy, setBusy] = useState` → "busy"; a second "busy" in the same
  // render is "busy#2"), so tests set and read behaviour by name, not by the order of hooks inside the component.
  let stateIndex = 0, refIndex = 0, pendingStateName, pendingRefName;
  const stateNames = new Map(), namedStates = [];
  const stateFiles = [source, ...(options.stateModules || [])].map(file => path.join(root, file));
  const host = ({ children }) => React.createElement('div', null, children);
  const button = p => { controls.push(p); return React.createElement('button', null, p.children); };
  const native = {
    View: p => { if (p.onLayout) nativeViews.push(['layout', p]); if (options.captureStatisticsPlot && p.testID?.startsWith('statistics-bar-')) calls.push(['statisticsBar', p]); if (options.captureLayout && p.testID?.startsWith('authentication-')) calls.push(['headerLayout', p]); if (options.captureDecoration && p.testID?.startsWith('auth-')) calls.push(['authDecoration', p]); return React.createElement(host, p); }, Text: ({ children }) => React.createElement('span', null, children),
    ScrollView: p => { nativeViews.push(['scroll', p]); return React.createElement(host, p); },
    KeyboardAvoidingView: p => { nativeViews.push(['keyboard', p]); return React.createElement(host, p); },
    InputAccessoryView: p => React.createElement(host, p),
    Platform: { OS: options.platform || 'ios' }, PixelRatio: { get: () => options.pixelRatio || 3 }, Image: p => { images.push(p); return null; }, ActivityIndicator: () => null,
    Switch: p => { switches.push(p); return null; },
    Linking: { openURL: async url => calls.push(['openURL', url]) },
    BackHandler: { addEventListener: (name, callback) => { calls.push(['backHandler', name, callback]); return { remove: () => calls.push(['removeBackHandler']) }; } },
    Modal: p => { nativeViews.push(['modal', p]); return p.visible ? React.createElement(host, p) : null; },
    TextInput: p => { inputs.push(p); return null; }, TouchableOpacity: button, Pressable: button,
    RefreshControl: () => null, Alert: { alert: (...args) => calls.push(['alert', ...args]) },
    Keyboard: { dismiss: () => calls.push(['dismissKeyboard']), addListener: (name, callback) => { calls.push(['keyboardListener', name, callback]); return { remove: () => calls.push(['removeKeyboardListener', name]) }; } },
    useColorScheme: () => options.colorScheme || "light",
    useWindowDimensions: () => ({ width: options.width || 390, height: options.height || 844, fontScale: options.fontScale || 1 }),
    StyleSheet: { create: v => v, hairlineWidth: 1, absoluteFill: {}, flatten: function flatten(v) { return Array.isArray(v) ? Object.assign({}, ...v.map(flatten)) : v || undefined; } },
    Animated: { Value: class { constructor(value) { this.value = value; } }, spring: () => ({ start() {} }), timing: () => ({ start() {} }), View: host },
    FlatList: p => {
      lists.push(p);
      const element = item => typeof item === 'function' ? React.createElement(item) : item;
      return React.createElement('div', null, element(p.ListHeaderComponent),
        p.data.length ? p.data.map((item, index) => React.createElement(React.Fragment, { key: index }, p.renderItem({ item, index }))) : element(p.ListEmptyComponent),
        element(p.ListFooterComponent));
    },
  };
  const router = { push: r => routes.push(r), navigate: r => routes.push(r), replace: r => routes.push(['replace', r]), dismissTo: r => routes.push(['dismissTo', r]), canGoBack: () => options.canGoBack !== false, back: () => routes.push('back') };
  const Tabs = p => { calls.push(['tabs', p]); return React.createElement(host, null, p.tabBar(options.tabProps), p.children); };
  Tabs.Screen = () => null;
  const mocks = {
    'i18next': { __esModule: true, default: i18n },
    '@/src/i18n': {
      getStoredLanguage: async () => options.storedLanguage || 'system',
      getSystemLanguage: () => options.systemLanguage || 'pt',
      changeAppLanguage: async language => {
        calls.push(['changeAppLanguage', language]);
        if (options.languageError) throw options.languageError;
        return language;
      },
    },
    'react-native': native,
    'react-native-view-shot': {captureRef:async()=>'/tmp/test.png',releaseCapture:uri=>calls.push(['releaseCapture',uri])},
    'expo-sharing': {isAvailableAsync:async()=>true,shareAsync:async(...args)=>calls.push(['shareImage',...args])},
    'react-native-safe-area-context': { SafeAreaView: p => { nativeViews.push(['safeArea', p]); return React.createElement(host, p); }, useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }), SafeAreaInsetsContext: { Provider: p => { calls.push(['safeAreaInsets', p.value]); return React.createElement(host, null, p.children); } } },
    '@expo/vector-icons': { MaterialIcons: () => null, MaterialCommunityIcons: () => null, Ionicons: () => null, AntDesign: () => null, Feather: () => null },
    'expo-image': { Image: p => { images.push(p); return null; } },
    'expo-constants': { __esModule: true, default: { expoConfig: { version: '1.0.0' } } },
    'expo-status-bar': { StatusBar: p => { calls.push(['statusBar', p]); return null; } },
    'expo-router': { router, Tabs, Redirect: p => { redirects.push(p.href); return null; }, useRouter: () => router, usePathname: () => options.pathname || '/dashboard', useNavigation: () => ({ dispatch: action => calls.push(['navigationDispatch', action]), openDrawer: () => routes.push('menu') }), useLocalSearchParams: () => options.params || ({ id: 'game-id' }), useFocusEffect(callback) { if (options.captureFocusEffects) effects.push(callback); },
      withLayoutContext: () => {
        const Tabs = p => { calls.push(['tabs', p]); return React.createElement(host, null, p.tabBar(options.tabProps), p.children); };
        Tabs.Screen = () => null;
        return Tabs;
      },
    },
    'expo-router/react-navigation': { usePreventRemove: (enabled, callback) => guards.push({ enabled, callback }) },
    'expo-router/js-top-tabs': { createMaterialTopTabNavigator: () => ({ Navigator: host }) },
    'react-i18next': { useTranslation: ns => ({ t: (key, opts) => i18n.t(key, { ns, ...opts }), i18n }) },
    'react-redux': { useSelector: fn => fn({ auth: { user: options.user || { id: 'me' } }, library: { items: options.library || [] } }), useDispatch: () => action => calls.push(['dispatch', action]) },
    'react-native-toast-message': { __esModule: true, default: { show: p => calls.push(['toast', p]) } },
    'expo-haptics': { impactAsync: async () => {}, ImpactFeedbackStyle: {}, notificationAsync: async () => {}, NotificationFeedbackType: { Success: 'success' } },
    'lottie-react-native': { __esModule: true, default: p => { if (options.captureIllustrations) calls.push(['lottie', p]); return null; } },
    '@react-native-community/datetimepicker': { __esModule: true, default: p => { datePickers.push(p); return null; } },
    'expo-image-picker': {
      MediaTypeOptions: { Images: 'images' },
      requestMediaLibraryPermissionsAsync: async () => { calls.push(['photoPermission']); return { granted: options.photoPermission !== false }; },
      launchImageLibraryAsync: async () => { calls.push(['pickPhoto']); return options.photoResult || { canceled: true }; },
    },
  };
  if (options.isolateAuth) mocks['@/src/features/auth/store/authSlice'] = { logout: () => ({ type: 'auth/logout' }) };
  const hooks = {
    useUserLibrary: () => ({ library: options.library || [], loading: !!options.loading, error: options.error, offline: !!options.offline, refetch: async () => calls.push(['refetch']) }),
    usePlayedGames: () => ({ playedGames: options.playedGames || [], loading: !!options.playedLoading, error: options.playedError, offline: !!options.playedOffline, refetch: async () => calls.push(['refetchPlayed']) }),
    usePendingJournal: () => ({ count: options.pendingJournalCount || 0 }),
    useLibraryActions: () => ({ loading: false, updateGame: async (...args) => calls.push(['updateGame', ...args]), removeGame: async (...args) => calls.push(['removeGame', ...args]), addGame: async (...args) => calls.push(['addGame', ...args]) }),
    useViewModePreference: () => ({ viewMode: options.viewMode || 'grid', setViewMode: value => calls.push(['viewMode', value]) }),
    useGameSuggestions: () => ({ suggestions: options.suggestions || [], loading: !!options.loading, error: options.error, hasMore: true, fetchSuggestions: async (...args) => calls.push(['fetchSuggestions', ...args]), resetSuggestions() {} }),
    useRecentSearches: () => ({ recentSearches: [], addSearch() {}, removeSearch() {}, clearSearches() {} }),
    useHotGames: () => ({ hotGames: [] }), useIsOnline: () => options.online !== false,
    usePersonalTags: () => ({ tags: options.personalTags ?? null, error: false, reload: async () => {},
      create: async name => { calls.push(['createTag', name]); return { id: 'new-tag', name, gameIds: [] }; }, rename: async (...a) => calls.push(['renameTag', ...a]),
      remove: async id => calls.push(['removeTag', id]), setGameTags: async (...a) => calls.push(['setGameTags', ...a]) }),
    useSuggestionTotal: (query, filters, enabled) => enabled ? (options.suggestionTotal ?? null) : null,
    useSuggestionSummary: (query, filters, enabled) => enabled && options.suggestionTotal != null
      ? { total: options.suggestionTotal, external: 'ok', excludedByFilters: 0, withoutSortData: 0, truncated: false, ...(options.suggestionSummary || {}) } : null,
    useFriends: () => ({ friends: options.friends || [], loading: !!options.friendsLoading, error: options.friendsError,
      refetch: async force => calls.push(['refetchFriends', force]) }),
    useGameSearch: () => ({ searchGame: async name => { calls.push(['searchGame', name]); return options.searchResult ?? null; }, loading: false }),
    useGameExperiences: id => { calls.push(['gameExperiences', id]); return { data: options.experiences ?? null, loading: false, error: !!options.experiencesError, reload: async () => calls.push(['reloadExperiences']) }; },
    // E8-02: the reload on return is recorded (topic and callback) so tests can run it; it never reloads by itself.
    useReloadOnReturn: (topic, reload) => { reloadsOnReturn.push([topic, reload]); return () => undefined; },
    useGameDurations: id => { calls.push(['gameDurations', id]); return { data: options.durations ?? null, loading: !!options.durationsLoading, error: !!options.durationsError, reload: async () => calls.push(['reloadDurations']) }; },
    useRegisterMatch: () => ({ loading: !!options.saving, error: options.error, savedMatchId: options.registerHook?.savedMatchId ?? null,
      submitMatch: async payload => { calls.push(['submitMatch', payload]); return options.createdMatch || null; } }),
    useGameSessions: () => ({ error: options.createSessionError, createSession: async payload => { calls.push(['createSession', payload]); return options.createdSession || null; } }),
    useResourceLanguage: () => ({ language: options.resourceLanguage || 'pt', appLanguage: 'pt', loaded: true, setLanguage: value => calls.push(['resourceLanguage', value]) }),
    useGameResources: (gameId, language, enabled) => { if (enabled) calls.push(['gameResources', gameId, language]); return { data: options.resources || null, loading: false, error: !!options.resourcesError, reload: async () => calls.push(['reloadResources']) }; },
  };
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = new Module(filename);
    cache.set(filename, module); module.filename = filename; module.paths = Module._nodeModulePaths(path.dirname(filename));
    module.require = id => {
      if (id.endsWith('.png') || id.endsWith('.webp') || id.endsWith('.svg')) return 1;
      if (id === 'react' && [source, ...(options.stateModules || [])].some(file => filename === path.join(root, file))) return { ...React,
        // Refs are given by variable name (refs: { capture: … }), like states; a position still works for unnamed ones.
        useRef: options.refs ? (initial => { const index=refIndex++, name=pendingRefName; pendingRefName=undefined; const key=name??index;
          if (name && Object.hasOwn(options.refs, index)) throw new Error(`Ref ${index} is named: use refs["${name}"]`);
          return options.refs[key]??(options.refs[key]={current:initial}); }) : React.useRef,
        useEffect: options.captureEffects ? (callback => { effects.push(callback); }) : React.useEffect,
        useState: initial => {
        const index = stateIndex++, name = pendingStateName; pendingStateName = undefined;
        let key = index;
        if (name) { const seen = (stateNames.get(name) || 0) + 1; stateNames.set(name, seen); key = seen > 1 ? `${name}#${seen}` : name; namedStates.push([index, key]); }
        const states = options.states || {};
        if (name && Object.hasOwn(states, index)) throw new Error(`State ${index} is named: use states["${key}"]`);
        const [value] = React.useState(Object.hasOwn(states, key) ? states[key] : initial);
        return [value, next => updates.push([key, typeof next === 'function' ? next(value) : next])];
      } };
      if (mocks[id]) return mocks[id];
      if (options.stubFriendActions && id.endsWith('/FriendActionsMenu')) return {
        FriendActionsMenu: p => { calls.push(['friendActions', p]); return null; },
      };
      if (options.stubRegisterForm && (id.endsWith('/RegisterMatchForm') || id.endsWith('/MatchRegistration'))) return { __esModule: true,
        default: p => { calls.push(['registerForm', p]); return null; } };
      const hook = id.split('/').pop();
      if (!options.realReportHook && id.endsWith('/hooks/useReport')) return { __esModule:true, default: (key) => { calls.push(['reportKey',key]); return { data: options.statisticsReport || null, busy:!!options.reportBusy, error:!!options.reportError, refresh:()=>calls.push(['refreshReport']) }; } };
      if (!options.realStatisticsHook && id.endsWith('/hooks/useStatistics')) return { __esModule: true, default: query => { calls.push(['statisticsQuery',query]); return { data: options.statisticsSummary || null, loading: !!options.statisticsLoading, error: !!options.statisticsError, refetch: () => calls.push(['refetchStatistics']) }; } };
      // useSuggestionTotal's module also exports useSuggestionSummary (the total and what the search could not do).
      if (id.includes('/hooks/') && hook === 'useSuggestionTotal') return { useSuggestionTotal: hooks.useSuggestionTotal, useSuggestionSummary: hooks.useSuggestionSummary };
      if (id.includes('/hooks/') && hooks[hook]) return { [hook]: hooks[hook], invalidateFriendsCache: () => calls.push(['invalidateFriendsCache']) };
      // Pure helpers of src/services (no requests) are the real ones.
      if (/\/services\/(dataRevision|networkError)$/.test(id)) return load(path.join(root, 'src/services/' + id.split('/').pop() + '.ts'));
      if (id.endsWith('/services/forgetSession')) return { forgetSessionMemory: () => { calls.push(['forgetSessionMemory']); } };
      if (id.includes('/services/') || id.includes('/friend-rankings/service') || (id==='./service' && filename.includes('/friend-rankings/'))) {
        const services = Object.fromEntries(Object.entries(options.services || {}).map(([method, result]) => [method, async (...args) => {
          calls.push([method, ...args]);
          if (result instanceof Error) throw result;
          if (typeof result === 'function') return result(...args);
          return result;
        }]));
        return { __esModule: true, askForNotificationsInContext: async (...args) => { calls.push(['askNotifications', ...args]); }, ...services, authService: services, tokenService: services, default: {
        getById: async id => { calls.push(['getById', id]); return options.game || null; },
        available: async () => false,
        getHistoryByGame: async id => { calls.push(['getHistoryByGame', id]); return []; },
        getUserRatingForGame: async () => null,
        getByGame: async id => { calls.push(['getByGame', id]); return []; },
        ...services,
      } };
      }
      if (id.startsWith('@/') || id.startsWith('.')) {
        const base = id.startsWith('@/') ? path.join(root, id.slice(2)) : path.resolve(path.dirname(filename), id);
        const resolved = [base, base + '.ts', base + '.tsx'].find(p => fs.existsSync(p) && fs.statSync(p).isFile());
        if (resolved) return load(resolved);
      }
      return require(id);
    };
    let code = fs.readFileSync(filename, 'utf8');
    if (stateFiles.includes(filename)) code = code.replace(/(\[\s*(\w+)\s*(?:,\s*\w+\s*)?,?\s*\]\s*=\s*)((?:React\.)?useState\b)/g, '$1__stateNamed("$2") || $3');
    if (stateFiles.includes(filename)) code = code.replace(/(\b(\w+)\s*=\s*)((?:React\.)?useRef\b)/g, '$1__refNamed("$2") || $3');
    globalThis.__stateNamed = name => { pendingStateName = name; };
    globalThis.__refNamed = name => { pendingRefName = name; };
    module._compile('const __DEV__ = false;\n' + ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText, filename);
    return module.exports;
  }
  const component = load(path.join(root, source))[exportName];
  const html = renderToStaticMarkup(React.createElement(component, props));
  const unused = Object.keys(options.states || {}).filter(key => !namedStates.some(([, name]) => name === key) && !(Number(key) < stateIndex));
  if (unused.length) throw new Error(`Unknown states for ${source}: ${unused.join(', ')}`);
  return { html, reloadsOnReturn, controls, lists, routes, calls, inputs, updates, datePickers, effects, nativeViews, switches, images, guards, redirects, i18n, load: file => load(path.join(root, file)),
    async press(label) {
      const p = controls.find(c => c.accessibilityLabel === label) || controls.find(c =>
        renderToStaticMarkup(React.createElement(React.Fragment, null, c.children)).replace(/<[^>]+>/g, '') === label);
      if (!p) throw new Error(`Missing button: ${label}`);
      if (p.disabled) throw new Error(`Disabled button: ${label}`);
      await p.onPress({ stopPropagation() { calls.push(['stopPropagation']); } });
    },
  };
}
module.exports = { renderNative, loadTs };
