import { BlurTargetView } from 'expo-blur';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useRef, type ComponentRef } from 'react';
import { StyleSheet, type View } from 'react-native';

import { QuickCamera } from '@/components/quick-camera';
import { CameraButton, TabBar, TabButton } from '@/components/tab-bar';
import { Colors } from '@/constants/theme';
import { useQuickCamera } from '@/hooks/use-quick-camera';

/** Экраны с нижней панелью. Альбом и остальные экраны лежат снаружи, поэтому закрывают её. */
export default function TabsLayout() {
  const content = useRef<ComponentRef<typeof View>>(null);
  const camera = useQuickCamera();

  return (
    <>
      <Tabs>
        <BlurTargetView ref={content} style={styles.content}>
          <TabSlot style={styles.slot} />
        </BlurTargetView>
        <TabList asChild>
          <TabBar blurTarget={content}>
            <TabTrigger name="albums" href="/" asChild>
              <TabButton
                label="Albums"
                icon={{ ios: 'square.grid.2x2.fill', android: 'grid_view', web: 'grid_view' }}
              />
            </TabTrigger>
            <CameraButton isLoading={camera.isOpening} onPress={camera.open} />
            <TabTrigger name="profile" href="/profile" asChild>
              <TabButton
                label="Profile"
                icon={{ ios: 'person.fill', android: 'person', web: 'person' }}
              />
            </TabTrigger>
          </TabBar>
        </TabList>
      </Tabs>
      <QuickCamera camera={camera} />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // Без этого вкладка растягивается по высоте содержимого и списки не прокручиваются.
  slot: {
    flexShrink: 1,
    flexBasis: 0,
  },
});
