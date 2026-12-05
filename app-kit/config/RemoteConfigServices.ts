import AsyncStorage from '@react-native-async-storage/async-storage';
// @ts-ignore
import remoteConfig from '@react-native-firebase/remote-config';

export interface AppConfig {
  showPaywall: boolean;
  splashPaywallCounter: number;
  splashPaywallSession: number;
  premiumScreenCloseTime: number;
  resumeAppOpen: boolean;
  introScreens: boolean;
  welcomeScreen: boolean;
  welcomeScreenCounter: number;
  splashInter: boolean;
  overallInter: boolean;
  overallNative: boolean;
  languageNative: boolean;
  onboardingNative: boolean;
  onboardingInter: boolean;
  interAdDelay: number;
  adCtaColor: string;
  homeAdValue: number; // 0 = no ad, 1 = native, 2 = collapsible banner
  sequenceOne: boolean; // true = Sequence 1 (IAP first), false = Sequence 2 (Ads first)
  splashInterSession: number;
  mainInterSession: number;
  onboardingSkipButton: boolean;
}

export const DEFAULT_CONFIG: AppConfig = {
  showPaywall: true,
  splashPaywallCounter: 4,
  splashPaywallSession: 1,
  premiumScreenCloseTime: 4,
  resumeAppOpen: true,
  introScreens: true,
  welcomeScreen: true,
  welcomeScreenCounter: 4,
  splashInter: true,
  overallInter: true,
  overallNative: true,
  languageNative: true,
  onboardingNative: true,
  onboardingInter: true,
  interAdDelay: 15,
  adCtaColor: '#E39434',
  homeAdValue: 3,
  sequenceOne: true,
  splashInterSession: 1,
  mainInterSession: 1,
  onboardingSkipButton: true,
};

const SESSION_COUNT_KEY = '@spendly_app_session_count';
const REMOTE_CONFIG_JSON_KEY = '@spendly_remote_config_json';
const FETCH_TIMEOUT_MS = 4_000;

class RemoteConfigService {
  private config: AppConfig = { ...DEFAULT_CONFIG };
  private sessionCount: number = 1;
  private initPromise: Promise<AppConfig> | null = null;

  async init(forceRefresh = false): Promise<AppConfig> {
    if (this.initPromise && !forceRefresh) {
      return this.initPromise;
    }

    this.initPromise = this.performInit(forceRefresh).finally(() => {
      this.initPromise = null;
    });

    return this.initPromise;
  }

  private async performInit(forceRefresh: boolean): Promise<AppConfig> {
    try {
      const storedSession = await AsyncStorage.getItem(SESSION_COUNT_KEY);
      const parsedSession = storedSession ? parseInt(storedSession, 10) : 0;
      const currentSession =
        Number.isFinite(parsedSession) && parsedSession >= 0
          ? parsedSession + 1
          : 1;
      this.sessionCount = currentSession;
      await AsyncStorage.setItem(SESSION_COUNT_KEY, String(currentSession));

      const storedConfig = await AsyncStorage.getItem(REMOTE_CONFIG_JSON_KEY);
      if (storedConfig) {
        this.config = this.sanitizeConfig({
          ...DEFAULT_CONFIG,
          ...JSON.parse(storedConfig),
        });
      }

      const remoteOverrides = await this.fetchFirebaseRemoteConfig(forceRefresh);
      if (remoteOverrides) {
        this.config = this.sanitizeConfig({
          ...this.config,
          ...remoteOverrides,
        });
        await AsyncStorage.setItem(
          REMOTE_CONFIG_JSON_KEY,
          JSON.stringify(this.config)
        );
      }
    } catch (e) {
      console.log('RemoteConfigService init error:', e);
    }

    return this.config;
  }

  private async fetchFirebaseRemoteConfig(
    forceRefresh: boolean
  ): Promise<Partial<AppConfig> | null> {
    try {
      const instance = remoteConfig();

      await instance.setConfigSettings({
        minimumFetchIntervalMillis:
          __DEV__ || forceRefresh ? 0 : 3_600_000,
      });

      await instance.setDefaults(
        DEFAULT_CONFIG as unknown as Record<string, boolean | number | string>
      );

      await Promise.race([
        instance.fetchAndActivate(),
        new Promise<boolean>((resolve) =>
          setTimeout(() => resolve(false), FETCH_TIMEOUT_MS)
        ),
      ]);

      return {
        showPaywall: instance.getValue('showPaywall').asBoolean(),
        splashPaywallCounter: instance
          .getValue('splashPaywallCounter')
          .asNumber(),
        splashPaywallSession: instance
          .getValue('splashPaywallSession')
          .asNumber(),
        premiumScreenCloseTime: instance
          .getValue('premiumScreenCloseTime')
          .asNumber(),
        resumeAppOpen: instance.getValue('resumeAppOpen').asBoolean(),
        introScreens: instance.getValue('introScreens').asBoolean(),
        welcomeScreen: instance.getValue('welcomeScreen').asBoolean(),
        welcomeScreenCounter: instance
          .getValue('welcomeScreenCounter')
          .asNumber(),
        splashInter: instance.getValue('splashInter').asBoolean(),
        overallInter: instance.getValue('overallInter').asBoolean(),
        overallNative: instance.getValue('overallNative').asBoolean(),
        languageNative: instance.getValue('languageNative').asBoolean(),
        onboardingNative: instance.getValue('onboardingNative').asBoolean(),
        onboardingInter: instance.getValue('onboardingInter').asBoolean(),
        interAdDelay: instance.getValue('interAdDelay').asNumber(),
        adCtaColor: instance.getValue('adCtaColor').asString(),
        homeAdValue: instance.getValue('homeAdValue').asNumber(),
        sequenceOne: instance.getValue('sequenceOne').asBoolean(),
        splashInterSession: instance
          .getValue('splashInterSession')
          .asNumber(),
        mainInterSession: instance.getValue('mainInterSession').asNumber(),
        onboardingSkipButton: instance
          .getValue('onboardingSkipButton')
          .asBoolean(),
      };
    } catch (error) {
      console.log('RemoteConfigService Firebase fetch skipped/error:', error);
      return null;
    }
  }

  private sanitizeConfig(raw: Partial<AppConfig>): AppConfig {
    const cleanColor =
      typeof raw.adCtaColor === 'string' &&
      /^#[0-9A-Fa-f]{6,8}$/.test(raw.adCtaColor.trim())
        ? raw.adCtaColor.trim()
        : DEFAULT_CONFIG.adCtaColor;

    const toSafeNumber = (val: unknown, fallback: number): number => {
      const num = typeof val === 'number' ? val : Number(val);
      return Number.isFinite(num) ? num : fallback;
    };

    const toSafeBoolean = (val: unknown, fallback: boolean): boolean =>
      typeof val === 'boolean' ? val : fallback;

    return {
      showPaywall: toSafeBoolean(raw.showPaywall, DEFAULT_CONFIG.showPaywall),
      splashPaywallCounter: toSafeNumber(
        raw.splashPaywallCounter,
        DEFAULT_CONFIG.splashPaywallCounter
      ),
      splashPaywallSession: toSafeNumber(
        raw.splashPaywallSession,
        DEFAULT_CONFIG.splashPaywallSession
      ),
      premiumScreenCloseTime: toSafeNumber(
        raw.premiumScreenCloseTime,
        DEFAULT_CONFIG.premiumScreenCloseTime
      ),
      resumeAppOpen: toSafeBoolean(
        raw.resumeAppOpen,
        DEFAULT_CONFIG.resumeAppOpen
      ),
      introScreens: toSafeBoolean(
        raw.introScreens,
        DEFAULT_CONFIG.introScreens
      ),
      welcomeScreen: toSafeBoolean(
        raw.welcomeScreen,
        DEFAULT_CONFIG.welcomeScreen
      ),
      welcomeScreenCounter: toSafeNumber(
        raw.welcomeScreenCounter,
        DEFAULT_CONFIG.welcomeScreenCounter
      ),
      splashInter: toSafeBoolean(raw.splashInter, DEFAULT_CONFIG.splashInter),
      overallInter: toSafeBoolean(
        raw.overallInter,
        DEFAULT_CONFIG.overallInter
      ),
      overallNative: toSafeBoolean(
        raw.overallNative,
        DEFAULT_CONFIG.overallNative
      ),
      languageNative: toSafeBoolean(
        raw.languageNative,
        DEFAULT_CONFIG.languageNative
      ),
      onboardingNative: toSafeBoolean(
        raw.onboardingNative,
        DEFAULT_CONFIG.onboardingNative
      ),
      onboardingInter: toSafeBoolean(
        raw.onboardingInter,
        DEFAULT_CONFIG.onboardingInter
      ),
      interAdDelay: toSafeNumber(raw.interAdDelay, DEFAULT_CONFIG.interAdDelay),
      adCtaColor: cleanColor,
      homeAdValue: toSafeNumber(raw.homeAdValue, DEFAULT_CONFIG.homeAdValue),
      sequenceOne: toSafeBoolean(raw.sequenceOne, DEFAULT_CONFIG.sequenceOne),
      splashInterSession: toSafeNumber(
        raw.splashInterSession,
        DEFAULT_CONFIG.splashInterSession
      ),
      mainInterSession: toSafeNumber(
        raw.mainInterSession,
        DEFAULT_CONFIG.mainInterSession
      ),
      onboardingSkipButton: toSafeBoolean(
        raw.onboardingSkipButton,
        DEFAULT_CONFIG.onboardingSkipButton
      ),
    };
  }

  getConfig(): AppConfig {
    return this.config;
  }

  getSessionCount(): number {
    return this.sessionCount;
  }

  shouldShowPaywall(): boolean {
    if (!this.config.showPaywall) return false;
    return (
      this.sessionCount >= this.config.splashPaywallSession &&
      this.sessionCount <= this.config.splashPaywallCounter
    );
  }

  shouldShowWelcomeScreen(): boolean {
    if (!this.config.welcomeScreen) return false;
    return this.sessionCount <= this.config.welcomeScreenCounter;
  }

  shouldShowSplashInter(): boolean {
    if (!this.config.splashInter) return false;
    return this.sessionCount >= this.config.splashInterSession;
  }

  shouldShowMainInter(): boolean {
    if (!this.config.overallInter) return false;
    return this.sessionCount >= this.config.mainInterSession;
  }
}

export const remoteConfigService = new RemoteConfigService();
export const remoteConfigManager = remoteConfigService;