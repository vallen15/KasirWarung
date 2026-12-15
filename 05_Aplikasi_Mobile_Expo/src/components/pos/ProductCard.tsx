import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '../../types/pos.types';
import { formatCurrency } from '../../utils/formatters';
import { useInventoryStore } from '../../store/useInventoryStore';
import { calculateMaxPortions, findRecipeForProduct } from '../../utils/hppEngine';
import { useTheme } from '../../hooks/useTheme';

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
  cartQty?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  cartQty = 0,
}) => {
  const theme = useTheme();
  const [imageError, setImageError] = useState(false);
  const inventory = useInventoryStore((state) => state.inventory);
  const recipes = useInventoryStore((state) => state.recipes);

  const recipe = findRecipeForProduct(recipes, product.id, product.name, product.recipeId);

  const maxPortions = recipe ? calculateMaxPortions(recipe, inventory) : 999;
  const remainingAfterCart = maxPortions < 999 ? Math.max(0, maxPortions - cartQty) : 999;
  const isOutOfStock = product.isAvailable === false || maxPortions <= 0;
  const isLimitReached = maxPortions < 999 && remainingAfterCart <= 0;

  const hasValidImage = Boolean(product.imageUrl) && !imageError;
  const isDrink = product.category.toLowerCase().includes('minum');

  return (
    <Pressable
      disabled={isOutOfStock}
      onPress={() => onAddToCart(product)}
      accessible={true}
      accessibilityLabel={product.name}
      testID={`product-card-${product.id}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? theme.accentSoft : theme.bgCard,
          borderColor:
            cartQty > 0
              ? theme.accent
              : pressed
              ? theme.accent
              : theme.borderSubtle,
          opacity: isOutOfStock ? 0.5 : 1,
        },
      ]}
    >
      {/* Compact Image Header */}
      <View style={[styles.imageBox, { backgroundColor: theme.bgSurface }]}>
        {hasValidImage ? (
          <Image
            source={{ uri: product.imageUrl as string }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <View style={styles.placeholderContainer}>
            <Ionicons
              name={isDrink ? 'cafe-outline' : 'restaurant-outline'}
              size={26}
              color={theme.textMuted}
            />
            <Text style={[styles.placeholderText, { color: theme.textMuted }]}>
              {product.category}
            </Text>
          </View>
        )}

        {cartQty > 0 && (
          <View style={[styles.cartBadge, { backgroundColor: theme.accent }]}>
            <Text style={styles.cartBadgeText}>{cartQty}x</Text>
          </View>
        )}

        {isOutOfStock && (
          <View style={[styles.outOfStockBadge, { backgroundColor: theme.danger }]}>
            <Text style={styles.outOfStockText}>Habis</Text>
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <View>
          <Text style={[styles.name, { color: theme.textPrimary }]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.category, { color: isLimitReached && !isOutOfStock ? theme.warningText : theme.textMuted }]}>
            {product.category}
            {maxPortions < 999 && !isOutOfStock
              ? isLimitReached
                ? ' • Batas Stok'
                : ` • Sisa ${remainingAfterCart}`
              : ''}
          </Text>
        </View>

        <View style={[styles.footer, { borderTopColor: theme.borderSubtle }]}>
          <Text style={[styles.price, { color: theme.accentText }]}>
            {formatCurrency(product.price)}
          </Text>
          <View style={[styles.plusBtn, { backgroundColor: theme.accent }]}>
            <Ionicons name="add" size={14} color="#ffffff" />
          </View>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    justifyContent: 'space-between',
    flex: 1,
    margin: 4,
    minHeight: 168,
  },
  imageBox: {
    height: 82,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 7,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  placeholderText: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cartBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  cartBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  outOfStockBadge: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  outOfStockText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  info: {
    flex: 1,
    justifyContent: 'space-between',
  },
  name: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 15,
  },
  category: {
    fontSize: 9,
    marginTop: 2,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
  },
  price: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  plusBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
