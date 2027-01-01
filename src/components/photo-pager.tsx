import { useLayoutEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DeletedPhoto } from '@/components/deleted-photo';
import type { PhotoFlight } from '@/hooks/use-photo-flight';
import { ZoomablePhoto } from '@/components/zoomable-photo';
import type { Photo } from '@/lib/photos';

/** Фото закрывается, если протянуть его вниз на столько точек… */
const CLOSE_DISTANCE = 120;
/** …или резко смахнуть с такой скоростью (точек в секунду). */
const CLOSE_VELOCITY = 800;

type PhotoPagerProps = {
  photos: Photo[];
  index: number;
  isPrivate: boolean;
  /** Пока true, листать и закрывать свайпом нельзя. */
  isLocked: boolean;
  /** Насколько фото оттянули вниз. По этому же числу исчезают кнопки и фон. */
  offsetY: SharedValue<number>;
  /** Полёт фото из миниатюры и обратно. */
  flight: PhotoFlight;
  /** Текущее фото нарисовалось на экране. */
  onDisplay: () => void;
  /** Фото, которое сейчас удаляется или уезжает после удаления. */
  deleted: { photo: Photo; direction: 1 | -1 | null } | null;
  onDeletedGone: (id: string) => void;
  onChangeIndex: (index: number) => void;
  /** id приближенного фото или null. */
  zoomedId: string | null;
  onZoomChange: (id: string, isZoomed: boolean) => void;
  onTap: () => void;
};

/** Листает фото влево и вправо, свайп вниз закрывает просмотр. При зуме и то и другое выключено. */
export function PhotoPager({
  photos,
  index,
  isPrivate,
  isLocked,
  offsetY,
  flight,
  onDisplay,
  deleted,
  onDeletedGone,
  onChangeIndex,
  zoomedId,
  onZoomChange,
  onTap,
}: PhotoPagerProps) {
  const { width, height } = useWindowDimensions();
  const { progress, prepare, flyAway } = flight;
  // Горизонтальный список не растягивает фото по высоте, поэтому измеряем её сами.
  // До измерения берём высоту окна: фото начинает расти из миниатюры сразу.
  const [pageHeight, setPageHeight] = useState(height);
  const list = useRef<FlatList<Photo>>(null);
  const listX = useSharedValue(0);

  // Если фото удалили или экран повернули, возвращаем текущее фото на место.
  const position = useRef({ index, count: photos.length, width });
  useLayoutEffect(() => {
    const previous = position.current;
    position.current = { index, count: photos.length, width };
    if (previous.count !== photos.length || previous.width !== width) {
      list.current?.scrollToOffset({ offset: index * width, animated: false });
    }
  }, [index, photos.length, width]);

  const isZoomed = zoomedId !== null && photos[index]?.id === zoomedId;
  // Пальцы могли успеть сдвинуть список. Раз листание выключается, ставим фото ровно.
  useLayoutEffect(() => {
    if (isZoomed) list.current?.scrollToOffset({ offset: index * width, animated: false });
  }, [isZoomed, index, width]);

  const pan = usePanGesture({
    enabled: !isLocked && !isZoomed,
    maxPointers: 1,
    // Включается только при движении вниз. Движение вбок оставляем листанию.
    activeOffsetY: 15,
    failOffsetX: [-15, 15],
    onActivate: () => {
      'worklet';
      scheduleOnRN(prepare);
    },
    onUpdate: (event) => {
      'worklet';
      offsetY.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      'worklet';
      const isFarEnough = event.translationY > CLOSE_DISTANCE;
      const isFastEnough = event.translationY > 0 && event.velocityY > CLOSE_VELOCITY;
      if (!event.canceled && (isFarEnough || isFastEnough)) {
        flyAway();
      } else {
        offsetY.set(withSpring(0, { overshootClamping: true }));
      }
    },
  });

  const dragStyle = useAnimatedStyle(() => {
    // Пока фото летит в миниатюру, сдвиг от свайпа плавно сходит на нет.
    const drag = offsetY.get() * (1 - progress.get());
    return {
      transform: [{ translateY: drag }, { scale: interpolate(drag, [0, height], [1, 0.7]) }],
    };
  });

  const listStyle = useAnimatedStyle(() => ({ transform: [{ translateX: listX.get() }] }));

  return (
    <GestureDetector gesture={pan} touchAction={isZoomed ? 'none' : 'pan-x'}>
      <Animated.View
        onLayout={({ nativeEvent }) => setPageHeight(nativeEvent.layout.height)}
        style={[styles.pager, styles.clipped, dragStyle]}>
        <Animated.View style={[styles.pager, listStyle]}>
          <FlatList
            ref={list}
            data={photos}
            horizontal
            pagingEnabled
            scrollEnabled={!isLocked && !isZoomed}
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(photo) => photo.id}
            // В памяти держим только текущее фото и соседние.
            initialNumToRender={1}
            windowSize={3}
            scrollEventThrottle={16}
            onScroll={({ nativeEvent }) => {
              const page = Math.round(nativeEvent.contentOffset.x / width);
              const next = Math.min(Math.max(page, 0), photos.length - 1);
              if (next !== index) onChangeIndex(next);
            }}
            renderItem={({ item, index: i }) => (
              <ZoomablePhoto
                photo={item}
                width={width}
                height={pageHeight}
                isPrivate={isPrivate}
                label={`Photo ${i + 1} of ${photos.length}`}
                isActive={i === index && !isLocked}
                isCurrent={i === index}
                flight={flight}
                onDisplay={onDisplay}
                isZoomed={item.id === zoomedId}
                onZoomChange={onZoomChange}
                onTap={onTap}
              />
            )}
          />
        </Animated.View>
        {deleted && (
          <DeletedPhoto
            key={deleted.photo.id}
            photo={deleted.photo}
            isPrivate={isPrivate}
            height={pageHeight}
            listX={listX}
            direction={deleted.direction}
            onDone={onDeletedGone}
          />
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  pager: {
    flex: 1,
  },
  // Фото уменьшается при свайпе вниз: не даём соседним выглядывать сбоку.
  clipped: {
    overflow: 'hidden',
  },
});
