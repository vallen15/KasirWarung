import React from 'react';
import TestRenderer, { ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';

/**
 * Factory mock React Native yang ringan dan 100% kompatibel dengan react-test-renderer di Node.
 * Mendukung Pressable (termasuk fungsi style/children), TextInput, Modal (visible check), Switch, dll.
 */
export function createReactNativeMock(overrides?: {
  alert?: jest.Mock;
  openURL?: jest.Mock;
  share?: jest.Mock;
}) {
  const ReactLib = require('react');
  const makeHost = (name: string) =>
    ReactLib.forwardRef((props: any, ref: any) => {
      const { children, style, ...rest } = props;
      const resolvedStyle = typeof style === 'function' ? style({ pressed: false }) : style;
      const resolvedChildren =
        typeof children === 'function' ? children({ pressed: false }) : children;
      return ReactLib.createElement(name, { ...rest, style: resolvedStyle, ref }, resolvedChildren);
    });

  const Modal = (props: any) => {
    if (!props.visible) return null;
    return ReactLib.createElement('Modal', props, props.children);
  };

  return {
    View: makeHost('View'),
    Text: makeHost('Text'),
    TextInput: makeHost('TextInput'),
    Pressable: makeHost('Pressable'),
    TouchableOpacity: makeHost('TouchableOpacity'),
    ScrollView: makeHost('ScrollView'),
    Image: makeHost('Image'),
    ActivityIndicator: makeHost('ActivityIndicator'),
    Switch: makeHost('Switch'),
    SafeAreaView: makeHost('SafeAreaView'),
    KeyboardAvoidingView: makeHost('KeyboardAvoidingView'),
    Modal,
    StyleSheet: {
      create: (s: any) => s,
      flatten: (s: any) => s,
    },
    Alert: {
      alert: overrides?.alert || jest.fn(),
    },
    Platform: {
      OS: 'android',
      select: (obj: any) => obj.android ?? obj.default,
    },
    Linking: {
      openURL: overrides?.openURL || jest.fn(() => Promise.resolve()),
    },
    Share: {
      share: overrides?.share || jest.fn(() => Promise.resolve({ action: 'sharedAction' })),
    },
    Dimensions: {
      get: () => ({ width: 412, height: 915 }),
    },
  };
}

export function extractText(node: ReactTestInstance): string {
  const parts: string[] = [];
  const walk = (n: any, insideText = false) => {
    if (typeof n === 'string' || typeof n === 'number') {
      parts.push(String(n));
    } else if (n && Array.isArray(n.children)) {
      const isTextNode = n.type === 'Text';
      if (isTextNode) {
        const sub: string[] = [];
        const collect = (c: any) => {
          if (typeof c === 'string' || typeof c === 'number') sub.push(String(c));
          else if (c && Array.isArray(c.children)) c.children.forEach(collect);
        };
        n.children.forEach(collect);
        parts.push(sub.join(''));
      } else {
        n.children.forEach((c: any) => walk(c, insideText));
      }
    }
  };
  walk(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function getAllRenderedText(tree: ReactTestRenderer): string {
  return extractText(tree.root);
}

export function findByTestId(tree: ReactTestRenderer, testID: string): ReactTestInstance {
  const matches = tree.root.findAll((n) => n.props?.testID === testID && typeof n.type === 'string');
  if (matches.length === 0) {
    throw new Error(`Tidak ditemukan elemen dengan testID="${testID}"`);
  }
  return matches[0];
}

export function findInputByPlaceholder(
  tree: ReactTestRenderer,
  placeholderFragment: string
): ReactTestInstance {
  const matches = tree.root.findAll(
    (n) =>
      (n.type as any) === 'TextInput' &&
      typeof n.props?.placeholder === 'string' &&
      n.props.placeholder.toLowerCase().includes(placeholderFragment.toLowerCase())
  );
  if (matches.length === 0) {
    throw new Error(`Tidak ditemukan TextInput dengan placeholder mengandung "${placeholderFragment}"`);
  }
  return matches[0];
}

export function findPressableByText(
  tree: ReactTestRenderer,
  textFragment: string,
  index = 0
): ReactTestInstance {
  const matches = tree.root.findAll(
    (n) =>
      (n.type as any) === 'Pressable' &&
      extractText(n).toLowerCase().includes(textFragment.toLowerCase())
  );
  if (matches.length <= index) {
    throw new Error(
      `Tidak ditemukan Pressable ke-${index} dengan teks mengandung "${textFragment}"`
    );
  }
  return matches[index];
}

export function findPressableByA11yLabel(
  tree: ReactTestRenderer,
  labelFragment: string
): ReactTestInstance {
  const matches = tree.root.findAll(
    (n) =>
      (n.type as any) === 'Pressable' &&
      typeof n.props?.accessibilityLabel === 'string' &&
      n.props.accessibilityLabel.toLowerCase().includes(labelFragment.toLowerCase())
  );
  if (matches.length === 0) {
    throw new Error(`Tidak ditemukan Pressable dengan accessibilityLabel "${labelFragment}"`);
  }
  return matches[0];
}

export async function typeInto(input: ReactTestInstance, value: string): Promise<void> {
  await TestRenderer.act(async () => {
    input.props.onChangeText?.(value);
  });
}

export async function pressEl(el: ReactTestInstance): Promise<void> {
  await TestRenderer.act(async () => {
    await el.props.onPress?.();
  });
}

export async function renderScreen(element: React.ReactElement): Promise<ReactTestRenderer> {
  let tree!: ReactTestRenderer;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(element);
  });
  return tree;
}
