import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';
import { getApiErrorMessage, wakeUpBackend } from '../../services/api';
import { isEmailNotVerifiedError } from '../../services/authService';
import { AuthStackParamList } from '../../types/navigation';
import { PrimaryButton } from '../../components/PrimaryButton/PrimaryButton';
import { dataCy } from '../../utils/dataCy';
import { styles } from './Login.styles';

type LoginNavProp = NativeStackNavigationProp<AuthStackParamList, 'Login'>;
type LoginRouteProp = RouteProp<AuthStackParamList, 'Login'>;

export function Login() {
  const route = useRoute<LoginRouteProp>();
  const [email, setEmail] = useState(route.params?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { signIn } = useAuth();
  const navigation = useNavigation<LoginNavProp>();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  useEffect(() => {
    wakeUpBackend();
  }, []);

  useEffect(() => {
    if (route.params?.email) {
      setEmail(route.params.email);
    }
  }, [route.params?.email]);

  useEffect(() => {
    if (route.params?.successMessage) {
      setFeedback({
        type: 'success',
        title: 'Senha redefinida',
        message: route.params.successMessage,
      });
    }
  }, [route.params?.successMessage]);

  const handleLogin = async () => {
    setErrorMessage('');
    const emailLimpo = email.trim().toLowerCase();
    setFeedback(null);

    if (!emailLimpo || !password) {
      const msg = 'Por favor, preencha o e-mail e a senha.';
      setErrorMessage(msg);
      Alert.alert('Campos obrigatórios', msg);
      return;
    }

    setIsLoading(true);

    try {
      await signIn({
        email: emailLimpo,
        password,
      });
    } catch (error) {
      if (isEmailNotVerifiedError(error)) {
        navigation.navigate('VerificarEmail', {
          email: emailLimpo,
          password,
        });
        return;
      }
      console.error('Erro no login:', error);
      const mensagem = getApiErrorMessage(
        error,
        'Credenciais inválidas ou não foi possível conectar ao servidor.'
      );
      setErrorMessage(mensagem);
      Alert.alert('Erro na Autenticação', mensagem);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, isDesktop && styles.containerDesktop]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        horizontal={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        bounces={false}
        alwaysBounceVertical={false}
        alwaysBounceHorizontal={false}
        overScrollMode="never"
        directionalLockEnabled
      >
        <View style={[styles.contentBox, isDesktop && styles.contentBoxDesktop]}>
          <Image
            source={require('../../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />

          <View style={styles.inputContainer}>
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
              {...dataCy('input-email')}
            />

            <Text style={styles.label}>Senha</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Sua senha de acesso"
                placeholderTextColor="#7E758C"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (feedback) setFeedback(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                {...dataCy('input-senha')}
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeButton}
                hitSlop={8}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color="#4B0082"
                />
              </Pressable>
            </View>

            <Pressable
              onPress={() =>
                navigation.navigate('EsqueciSenha', {
                  email: email.trim().toLowerCase() || undefined,
                })
              }
              hitSlop={8}
              style={({ pressed }) => [
                styles.forgotPasswordPressable,
                pressed && styles.forgotPasswordPressed,
              ]}
            >
              <Text style={styles.forgotPasswordText}>Esqueci minha senha</Text>
            </Pressable>
          </View>

          {!!errorMessage && (
            <View style={styles.errorContainer} {...dataCy('mensagem-erro')}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          <PrimaryButton
            title="Entrar"
            onPress={handleLogin}
            isLoading={isLoading}
            {...dataCy('btn-entrar')}
          />

          <Pressable
            onPress={() => navigation.navigate('Cadastro')}
            style={({ pressed }) => [
              styles.registerPressable,
              pressed && styles.registerPressed,
            ]}
          >
            <Text style={styles.registerText}>
              Não tem conta? <Text style={styles.registerLink}>Cadastre-se</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
