import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, ControlHeight, Radius, Spacing } from '@/constants/theme';

type Setting = {
  title: string;
  subtitle?: string;
  icon: SymbolViewProps['name'];
  /** Что написано на листе, который открывается по нажатию. */
  details: string[];
};

const SETTINGS: Setting[] = [
  {
    title: 'Sign in with email',
    subtitle: 'Keep your albums on a new phone',
    icon: { ios: 'envelope', android: 'mail', web: 'mail' },
    // Заглушка: вход по почте ещё не сделан.
    details: [
      'Coming soon.',
      'For now your albums are tied to this phone. If you delete the app, you’ll lose access to them.',
    ],
  },
  {
    title: 'Notifications',
    icon: { ios: 'bell', android: 'notifications', web: 'notifications' },
    details: ['Vivi doesn’t send notifications yet.'],
  },
  {
    title: 'Privacy',
    icon: { ios: 'lock', android: 'lock', web: 'lock' },
    details: [
      'Only people who joined an album can see its photos.',
      'In private albums screenshots are blocked and photos can’t be saved.',
      'Your name and photo are visible to people who share an album with you.',
    ],
  },
  {
    title: 'Help',
    icon: { ios: 'questionmark.circle', android: 'help', web: 'help' },
    details: [
      'To invite friends, open an album and tap Invite.',
      'To join an album, tap Join with code on the Albums tab.',
      'If a photo didn’t upload, open the album and tap the photo to retry.',
    ],
  },
];

/** Список настроек в профиле. Каждая строка открывает лист с пояснением. */
export function SettingsList() {
  const [isOpen, setIsOpen] = useState(false);
  const [setting, setSetting] = useState(SETTINGS[0]);
  const close = () => setIsOpen(false);

  return (
    <View style={styles.list}>
      {SETTINGS.map((item, index) => (
        <Pressable
          key={item.title}
          accessibilityRole="button"
          onPress={() => {
            setSetting(item);
            setIsOpen(true);
          }}
          style={({ pressed }) => [
            styles.row,
            index > 0 && styles.divider,
            pressed && styles.pressed,
          ]}>
          <SymbolView name={item.icon} size={24} tintColor={Colors.textSecondary} />
          <View style={styles.text}>
            <ThemedText>{item.title}</ThemedText>
            {item.subtitle && (
              <ThemedText type="small" themeColor="textSecondary">
                {item.subtitle}
              </ThemedText>
            )}
          </View>
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={16}
            tintColor={Colors.textSecondary}
          />
        </Pressable>
      ))}
      <BottomSheet isModal isOpen={isOpen} onClose={close}>
        <ThemedText type="heading" style={styles.title}>
          {setting.title}
        </ThemedText>
        {setting.details.map((line) => (
          <ThemedText key={line} themeColor="textSecondary" style={styles.centered}>
            {line}
          </ThemedText>
        ))}
        <View style={styles.close}>
          <Button variant="secondary" title="Close" onPress={close} />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: Radius.medium,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  row: {
    minHeight: ControlHeight.large,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: BorderWidth,
    borderTopColor: Colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
  },
  title: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  close: {
    paddingTop: Spacing.two,
  },
});
