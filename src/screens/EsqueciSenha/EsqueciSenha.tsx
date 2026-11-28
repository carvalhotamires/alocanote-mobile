import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { authService } from '../../services/authService';
import { getApiErrorMessage } from '../../services/api';
import { AuthStackParamList } from '../../types/navigation';
import { PrimaryButton } from '../../components/PrimaryButton/PrimaryButton';
import { FeedbackBanner, FeedbackState } from '../../components/FeedbackBanner/FeedbackBanner';
import { styles } from './EsqueciSenha.styles';

type EsqueciSenhaNavProp = NativeStackNavigationProp<AuthStackParamList, 'EsqueciSenha'>;
type EsqueciSenhaRouteProp = RouteProp<AuthStackParamList, 'EsqueciSenha'>;

type ResetStage = 'solicitar' | 'redefinir';

const RESEND_COOLDOWN_SECONDS = 60;

export function EsqueciSenha() {
  const navigation = useNavigation<EsqueciSenhaNavProp>();
  const route = useRoute<EsqueciSenhaRouteProp>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const initialCode = route.params?.oobCode?.trim() || '';
  const [stage, setStage] = useState<ResetStage>(initialCode ? 'redefinir' : 'solicitar');
  const [email, setEmail] = useState(route.params?.email?.trim().toLowerCase() || '');
  const [codeOrLink, setCodeOrLink] = useState(initialCode);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState | null>(() => {
    if (!authService.isFirebaseConfigured()) {
      return {
        type: 'warning',
        title: 'Configuração pendente',
        message:
          'O envio de redefinição de senha depende das variáveis EXPO_PUBLIC_FIREBASE_* configuradas no ambiente.',
      };
    }
    return null;
  });

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const validateEmail = (value: string): string | null => {
    const emailLimpo = value.trim().toLowerCase();
    if (!emailLimpo) {
      setFeedback({
        type: 'warning',
        title: 'Campo obrigatório',
        message: 'Informe o e-mail cadastrado na sua conta.',
      });
      return null;
    }
    if (!emailLimpo.includes('@') || !emailLimpo.includes('.')) {
      setFeedback({
        type: 'warning',
        title: 'E-mail inválido',
        message: 'Digite um endereço de e-mail válido para continuar.',
      });
      return null;
    }
    return emailLimpo;
  };

  const handleSendResetEmail = async () => {
    setFeedback(null);
    const emailLimpo = validateEmail(email);
    if (!emailLimpo || cooldown > 0 || isSendingEmail) {
      return;
    }

    setIsSendingEmail(true);

    try {
      await authService.requestPasswordReset(emailLimpo);
      setEmail(emailLimpo);
      setStage('redefinir');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setFeedback({
        type: 'success',
        title: 'E-mail enviado',
        message:
          'Enviamos as instruções de redefinição para o seu e-mail. Confira a caixa de entrada e também a pasta de spam.',
      });
    } catch (error) {
      console.error('Erro ao solicitar redefinição de senha:', error);
      setFeedback({
        type: 'error',
        title: 'Não foi possível enviar',
        message: getApiErrorMessage(
          error,
          'Não foi possível enviar o e-mail de redefinição. Tente novamente.'
        ),
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleConfirmNewPassword = async () => {
    setFeedback(null);

    if (!codeOrLink.trim()) {
      setFeedback({
        type: 'warning',
        title: 'Código obrigatório',
        message: 'Cole o código ou link de redefinição recebido no seu e-mail.',
      });
      return;
    }

    const senhaLimpa = newPassword.trim();
    const confirmarLimpa = confirmNewPassword.trim();

    if (!senhaLimpa || !confirmarLimpa) {
      setFeedback({
        type: 'warning',
        title: 'Campos obrigatórios',
        message: 'Preencha a nova senha e a confirmação da nova senha.',
      });
      return;
    }

    if (senhaLimpa.length < 6) {
      setFeedback({
        type: 'warning',
        title: 'Senha muito curta',
        message: 'A nova senha deve ter pelo menos 6 caracteres.',
      });
      return;
    }

    if (senhaLimpa !== confirmarLimpa) {
      setFeedback({
        type: 'warning',
        title: 'Senhas divergentes',
        message: 'A nova senha e a confirmação devem ser iguais.',
      });
      return;
    }

    setIsSavingPassword(true);

    try {
      const result = await authService.confirmPasswordReset({
        codeOrLink,
        newPassword: senhaLimpa,
      });

      const resolvedEmail = result.email || email.trim().toLowerCase() || undefined;

      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'Login',
            params: {
              email: resolvedEmail,
              successMessage: 'Sua nova senha foi cadastrada com sucesso! Faça login para continuar.',
            },
          },
        ],
      });
    } catch (error) {
      console.error('Erro ao redefinir senha:', error);
      setFeedback({
        type: 'error',
        title: 'Erro ao definir nova senha',
        message: getApiErrorMessage(
          error,
          'Não foi possível cadastrar a nova senha. Verifique o código informado e tente novamente.'
        ),
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleBackToLogin = () => {
    navigation.navigate('Login', {
      email: email.trim().toLowerCase() || undefined,
    });
  };

  const handleGoToResetStage = () => {
    setFeedback(null);
    setStage('redefinir');
  };

  const handleGoToRequestStage = () => {
    setFeedback(null);
    setStage('solicitar');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screenWrapper, isDesktop && styles.screenWrapperDesktop]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 20, 28),
            paddingBottom: Math.max(insets.bottom + 24, 28),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.contentBox, isDesktop && styles.contentBoxDesktop]}>
          <View style={styles.iconBadge}>
            <Ionicons
              name={stage === 'solicitar' ? 'key-outline' : 'lock-open-outline'}
              size={38}
              color="#4B0082"
            />
          </View>

          {stage === 'solicitar' ? (
            <>
              <Text style={styles.title}>Esqueci minha senha</Text>
              <Text style={styles.subtitle}>
                Informe o e-mail cadastrado na sua conta para receber as instruções e cadastrar uma nova senha.
              </Text>

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>E-mail</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Seu e-mail cadastrado"
                  placeholderTextColor="#7E758C"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (feedback) setFeedback(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />
              </View>

              <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

              <PrimaryButton
                title={
                  cooldown > 0
                    ? `Aguarde (${cooldown}s) para reenviar`
                    : 'Enviar e-mail de redefinição'
                }
                onPress={handleSendResetEmail}
                isLoading={isSendingEmail}
                disabled={cooldown > 0}
              />

              <Pressable
                onPress={handleGoToResetStage}
                style={({ pressed }) => [
                  styles.switchStagePressable,
                  pressed && styles.switchStagePressed,
                ]}
              >
                <Text style={styles.switchStageText}>
                  Já tenho o código ou link para criar nova senha
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.title}>Criar nova senha</Text>
              <Text style={styles.subtitle}>
                Redefina pelo link recebido no e-mail ou cole o código/link abaixo para definir sua nova senha agora mesmo.
              </Text>

              {email.trim() ? (
                <View style={styles.emailPill}>
                  <Text style={styles.emailPillText}>{email.trim().toLowerCase()}</Text>
                </View>
              ) : null}

              <View style={styles.instructionsCard}>
                <View style={styles.instructionsHeader}>
                  <Ionicons name="mail-outline" size={18} color="#4B0082" />
                  <Text style={styles.instructionsTitle}>Como redefinir sua senha</Text>
                </View>

                <View style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Abra o e-mail de redefinição enviado (verifique também{' '}
                    <Text style={styles.stepTextBold}>Spam</Text> ou{' '}
                    <Text style={styles.stepTextBold}>Lixo eletrônico</Text>).
                  </Text>
                </View>

                <View style={[styles.stepRow, styles.stepRowLast]}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Toque no <Text style={styles.stepTextBold}>link do e-mail</Text> ou cole o link/código abaixo e digite sua{' '}
                    <Text style={styles.stepTextBold}>nova senha</Text>.
                  </Text>
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>Código ou link do e-mail</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Cole o link ou código recebido"
                  placeholderTextColor="#7E758C"
                  value={codeOrLink}
                  onChangeText={(text) => {
                    setCodeOrLink(text);
                    if (feedback) setFeedback(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.helperText}>
                  Aceita o código diretamente ou o link completo enviado no e-mail.
                </Text>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>Nova senha</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Mínimo de 6 caracteres"
                    placeholderTextColor="#7E758C"
                    value={newPassword}
                    onChangeText={(text) => {
                      setNewPassword(text);
                      if (feedback) setFeedback(null);
                    }}
                    secureTextEntry={!showNewPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable
                    onPress={() => setShowNewPassword((prev) => !prev)}
                    style={styles.eyeButton}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={22}
                      color="#4B0082"
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.label}>Confirmar nova senha</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Repita a nova senha"
                    placeholderTextColor="#7E758C"
                    value={confirmNewPassword}
                    onChangeText={(text) => {
                      setConfirmNewPassword(text);
                      if (feedback) setFeedback(null);
                    }}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Pressable
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    style={styles.eyeButton}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={22}
                      color="#4B0082"
                    />
                  </Pressable>
                </View>
              </View>

              <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

              <PrimaryButton
                title="Salvar nova senha"
                onPress={handleConfirmNewPassword}
                isLoading={isSavingPassword}
                disabled={isSendingEmail}
              />

              {email.trim() ? (
                <PrimaryButton
                  title={
                    cooldown > 0
                      ? `Reenviar e-mail (${cooldown}s)`
                      : 'Reenviar e-mail de redefinição'
                  }
                  variant="outline"
                  onPress={handleSendResetEmail}
                  isLoading={isSendingEmail}
                  disabled={cooldown > 0 || isSavingPassword}
                  style={styles.secondaryButton}
                />
              ) : (
                <PrimaryButton
                  title="Solicitar e-mail de redefinição"
                  variant="outline"
                  onPress={handleGoToRequestStage}
                  disabled={isSavingPassword}
                  style={styles.secondaryButton}
                />
              )}

              {email.trim() ? (
                <Pressable
                  onPress={handleGoToRequestStage}
                  style={({ pressed }) => [
                    styles.switchStagePressable,
                    pressed && styles.switchStagePressed,
                  ]}
                >
                  <Text style={styles.switchStageText}>Alterar e-mail informado</Text>
                </Pressable>
              ) : null}
            </>
          )}

          <Pressable
            onPress={handleBackToLogin}
            style={({ pressed }) => [
              styles.backPressable,
              pressed && styles.backPressablePressed,
            ]}
          >
            <Text style={styles.backText}>Voltar para o Login</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
