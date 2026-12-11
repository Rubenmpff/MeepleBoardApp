import { media, useThemeScheme } from "@/src/ui/theme";
import { useState } from "react";
import { Glyph, Button } from "@/src/ui/components";
import { Switch, TouchableOpacity, View, Linking } from "react-native";
import { Text } from "@/src/ui/Text";

import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AUTH_COLORS as AUTH } from "../../styles/authTheme";
import { UI_STYLES } from "@/src/styles/uiStyles";
import AuthLayout from "../../components/AuthLayout";
import AuthField from "../../components/AuthField";
import { AUTH_STYLES as styles } from "../../styles/authStyles";
import { useRegister } from "../../hooks/useRegister";

const COLORS = { ...AUTH, textMuted: AUTH.muted, onBackground: AUTH.text, border: AUTH.border, onPrimary: AUTH.onPrimary, success: AUTH.primary };

export default function SignUpScreen() {
  useThemeScheme();
  const router = useRouter();

  const { t } =
    useTranslation("auth");

  const {
    cancel,
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    acceptTerms,
    setAcceptTerms,
    legal,
    loading,
    handleSignUp,
  } = useRegister();
  // C12/D8: the links open the current published version; with none published yet they do nothing.
  const openLegal = (kind: "Terms" | "Privacy") => { const doc = legal.find(d => d.kind === kind); if (doc) void Linking.openURL(doc.url); };

  const [
    showPassword,
    setShowPassword,
  ] = useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  return (
    <AuthLayout title={t("visual.signUpTitle")} subtitle={t("visual.signUpSubtitle")} onBack={cancel} cancelForm={!!username || !!email || !!password || !!confirmPassword || acceptTerms || loading} backAccessibilityLabel={t(
        "signUp.backAccessibility"
      )}>

      <AuthField label={t(
        "signUp.username"
      )}
        placeholder={t(
          "signUp.username"
        )}
        placeholderTextColor={
          COLORS.textMuted
        }
        value={username}
        onChangeText={
          setUsername
        }
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        autoComplete="username-new" />

      <AuthField label={t(
        "signUp.email"
      )}
        placeholder={t(
          "signUp.email"
        )}
        placeholderTextColor={
          COLORS.textMuted
        }
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        value={email}
        onChangeText={setEmail}
        textContentType="emailAddress"
        autoComplete="email" />

      <AuthField label={t(
        "signUp.password"
      )}
        placeholder={t(
          "signUp.password"
        )}
        placeholderTextColor={
          COLORS.textMuted
        }
        secureTextEntry={
          !showPassword
        }
        value={password}
        onChangeText={
          setPassword
        }
        autoCapitalize="none"
        textContentType="newPassword"
        autoComplete="new-password">
        <TouchableOpacity
          onPress={() =>
            setShowPassword(
              (current) =>
                !current
            )
          }
          style={styles.eyeIcon}
          accessibilityRole="button"
          accessibilityLabel={t(
            showPassword
              ? "signUp.hidePassword"
              : "signUp.showPassword"
          )}
        >
          <Glyph
            name={
              showPassword
                ? "eye-off-outline"
                : "eye-outline"
            }
            size={20}
            color={
              COLORS.onBackground
            }
          />
        </TouchableOpacity>
      </AuthField>

      <Text style={styles.helper}>{t("registerValidation.weakPasswordDescription")}</Text>

      <AuthField label={t(
        "signUp.confirmPassword"
      )}
        placeholder={t(
          "signUp.confirmPassword"
        )}
        placeholderTextColor={
          COLORS.textMuted
        }
        secureTextEntry={
          !showConfirmPassword
        }
        value={
          confirmPassword
        }
        onChangeText={
          setConfirmPassword
        }
        autoCapitalize="none"
        textContentType="newPassword"
        autoComplete="new-password">
        <TouchableOpacity
          onPress={() =>
            setShowConfirmPassword(
              (current) =>
                !current
            )
          }
          style={styles.eyeIcon}
          accessibilityRole="button"
          accessibilityLabel={t(
            showConfirmPassword
              ? "signUp.hideConfirmPassword"
              : "signUp.showConfirmPassword"
          )}
        >
          <Glyph
            name={
              showConfirmPassword
                ? "eye-off-outline"
                : "eye-outline"
            }
            size={20}
            color={
              COLORS.onBackground
            }
          />
        </TouchableOpacity>
      </AuthField>

      <View
        style={
          styles.termsContainer
        }
      >
        <Switch hitSlop={8} ios_backgroundColor={AUTH.switchOff} accessibilityState={{ checked: acceptTerms }}
          accessibilityLabel={t("signUp.acceptAccessibility")} value={acceptTerms}
          onValueChange={
            setAcceptTerms
          }
          thumbColor={media.on}
          trackColor={{
            false:
              AUTH.switchOff,
            true:
              COLORS.primary,
          }}
        />

        {/* The sentence toggles too; the switch carries the accessible control. */}
        <Text
          style={styles.termsText}
          onPress={() => setAcceptTerms(value => !value)}
          accessible={false}
          suppressHighlighting
        >
          <Text>
            {t(
              "signUp.acceptPrefix"
            )}
          </Text>

          <Text style={styles.link} onPress={() => openLegal("Terms")}>
            {t(
              "signUp.terms"
            )}
          </Text>

          <Text>
            {t("signUp.and")}
          </Text>

          <Text style={styles.link} onPress={() => openLegal("Privacy")}>
            {t(
              "signUp.privacy"
            )}
          </Text>

          <Text>
            {t("signUp.end")}
          </Text>
        </Text>
      </View>

      <Button variant="primary" title={t("signUp.button")} onPress={handleSignUp} loading={loading} accessibilityLabel={t(
        "signUp.createAccessibility"
      )} />

      <TouchableOpacity
        style={UI_STYLES.control} onPress={() =>
          router.push("/signin")
        }
        accessibilityRole="button"
      >
        <Text
          style={
            styles.alreadyText
          }
        >
          {t(
            "signUp.alreadyHaveAccount"
          )}

          <Text
            style={
              styles.loginLink
            }
          >
            {t(
              "signUp.login"
            )}
          </Text>
        </Text>
      </TouchableOpacity>

    </AuthLayout>
  );
}
