import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

import { auth, db } from './firebase';
import { AuthContext } from './src/context/AuthContext';
import { COLORS } from './src/theme';

import AuthScreen from './src/screens/AuthScreen';
import RolePickerScreen from './src/screens/RolePickerScreen';
import HomeScreen from './src/screens/HomeScreen';
import NewJobScreen from './src/screens/NewJobScreen';
import JobDetailScreen from './src/screens/JobDetailScreen';
import CaptureScreen from './src/screens/CaptureScreen';
import SearchScreen from './src/screens/SearchScreen';
import WarrantyScreen from './src/screens/WarrantyScreen';
import WorkersScreen from './src/screens/WorkersScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const stackScreenOptions = {
  headerStyle: { backgroundColor: COLORS.surface },
  headerTintColor: COLORS.text,
  headerTitleStyle: { fontWeight: '700' },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: COLORS.background },
};

// ─── Shared stacks ────────────────────────────────────────────

function JobsStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'SiteDoc' }} />
      <Stack.Screen name="NewJob" component={NewJobScreen} options={{ title: 'New Job' }} />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: 'Job' }} />
    </Stack.Navigator>
  );
}

function CaptureStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Capture" component={CaptureScreen} options={{ title: 'Capture' }} />
    </Stack.Navigator>
  );
}

function SearchStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Search' }} />
      <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: 'Job' }} />
    </Stack.Navigator>
  );
}

function WarrantyStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Warranty" component={WarrantyScreen} options={{ title: 'Warranty & Compliance' }} />
    </Stack.Navigator>
  );
}

function WorkersStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Workers" component={WorkersScreen} options={{ title: 'Team' }} />
    </Stack.Navigator>
  );
}

// ─── Tab icons helper ──────────────────────────────────────────

function tabIcon(name, focused) {
  return <Ionicons name={focused ? name : `${name}-outline`} size={22} color={focused ? COLORS.primary : COLORS.textMuted} />;
}

const tabBarStyle = {
  backgroundColor: COLORS.surface,
  borderTopColor: COLORS.cardBorder,
  height: 60,
  paddingBottom: 8,
  paddingTop: 4,
};

// ─── Manager navigator (all 5 tabs) ───────────────────────────

function ManagerTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarStyle, tabBarActiveTintColor: COLORS.primary, tabBarInactiveTintColor: COLORS.textMuted, tabBarLabelStyle: { fontSize: 11, fontWeight: '600' } }}>
      <Tab.Screen name="Jobs" component={JobsStack} options={{ tabBarIcon: ({ focused }) => tabIcon('briefcase', focused) }} />
      <Tab.Screen name="CaptureTab" component={CaptureStack} options={{
        tabBarLabel: 'Capture',
        tabBarIcon: ({ focused }) => (
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: focused ? COLORS.primary : COLORS.card, justifyContent: 'center', alignItems: 'center', marginBottom: 4, borderWidth: focused ? 0 : 1, borderColor: COLORS.cardBorder }}>
            <Ionicons name="camera" size={24} color={focused ? COLORS.white : COLORS.textMuted} />
          </View>
        ),
      }} />
      <Tab.Screen name="SearchTab" component={SearchStack} options={{ tabBarLabel: 'Search', tabBarIcon: ({ focused }) => tabIcon('search', focused) }} />
      <Tab.Screen name="WarrantyTab" component={WarrantyStack} options={{ tabBarLabel: 'Warranty', tabBarIcon: ({ focused }) => tabIcon('shield-checkmark', focused) }} />
      <Tab.Screen name="TeamTab" component={WorkersStack} options={{ tabBarLabel: 'Team', tabBarIcon: ({ focused }) => tabIcon('people', focused) }} />
    </Tab.Navigator>
  );
}

// ─── Worker navigator (jobs + capture + search) ────────────────

function WorkerTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarStyle, tabBarActiveTintColor: COLORS.secondary, tabBarInactiveTintColor: COLORS.textMuted, tabBarLabelStyle: { fontSize: 11, fontWeight: '600' } }}>
      <Tab.Screen name="Jobs" component={JobsStack} options={{ tabBarLabel: 'My Jobs', tabBarIcon: ({ focused }) => <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} size={22} color={focused ? COLORS.secondary : COLORS.textMuted} /> }} />
      <Tab.Screen name="CaptureTab" component={CaptureStack} options={{
        tabBarLabel: 'Capture',
        tabBarIcon: ({ focused }) => (
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: focused ? COLORS.secondary : COLORS.card, justifyContent: 'center', alignItems: 'center', marginBottom: 4, borderWidth: focused ? 0 : 1, borderColor: COLORS.cardBorder }}>
            <Ionicons name="camera" size={24} color={focused ? COLORS.white : COLORS.textMuted} />
          </View>
        ),
      }} />
      <Tab.Screen name="SearchTab" component={SearchStack} options={{ tabBarLabel: 'Search', tabBarIcon: ({ focused }) => <Ionicons name={focused ? 'search' : 'search-outline'} size={22} color={focused ? COLORS.secondary : COLORS.textMuted} /> }} />
    </Tab.Navigator>
  );
}

// ─── Customer navigator (my jobs only) ────────────────────────

function CustomerTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false, tabBarStyle, tabBarActiveTintColor: COLORS.green, tabBarInactiveTintColor: COLORS.textMuted, tabBarLabelStyle: { fontSize: 11, fontWeight: '600' } }}>
      <Tab.Screen name="Jobs" component={JobsStack} options={{ tabBarLabel: 'My Jobs', tabBarIcon: ({ focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={focused ? COLORS.green : COLORS.textMuted} /> }} />
      <Tab.Screen name="CaptureTab" component={CaptureStack} options={{
        tabBarLabel: 'Upload',
        tabBarIcon: ({ focused }) => (
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: focused ? COLORS.green : COLORS.card, justifyContent: 'center', alignItems: 'center', marginBottom: 4, borderWidth: focused ? 0 : 1, borderColor: COLORS.cardBorder }}>
            <Ionicons name="cloud-upload" size={24} color={focused ? COLORS.white : COLORS.textMuted} />
          </View>
        ),
      }} />
    </Tab.Navigator>
  );
}

// ─── Root ──────────────────────────────────────────────────────

export default function App() {
  const [user, setUser] = useState(undefined);
  const [userProfile, setUserProfile] = useState(null);
  const [needsRolePick, setNeedsRolePick] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (snap.exists()) {
            setUserProfile({ uid: firebaseUser.uid, ...snap.data() });
            setNeedsRolePick(false);
          } else {
            // New Google user — no Firestore profile yet, show role picker
            setUserProfile(null);
            setNeedsRolePick(true);
          }
        } catch {
          setUserProfile({ uid: firebaseUser.uid, role: 'manager' });
          setNeedsRolePick(false);
        }
      } else {
        setUserProfile(null);
        setNeedsRolePick(false);
      }
    });
    return unsub;
  }, []);

  if (user === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  function MainNavigator() {
    const role = userProfile?.role;
    if (role === 'worker') return <WorkerTabs />;
    if (role === 'customer') return <CustomerTabs />;
    return <ManagerTabs />;
  }

  return (
    <AuthContext.Provider value={{ user, userProfile }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <NavigationContainer>
          {user && needsRolePick ? (
            // Google sign-in: user exists but no Firestore profile yet
            <RolePickerScreen
              onRoleSet={(profile) => {
                setUserProfile(profile);
                setNeedsRolePick(false);
              }}
            />
          ) : user ? (
            <MainNavigator />
          ) : (
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name="Auth" component={AuthScreen} />
            </Stack.Navigator>
          )}
        </NavigationContainer>
      </SafeAreaProvider>
    </AuthContext.Provider>
  );
}
