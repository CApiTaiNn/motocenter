<script setup lang="ts">
import CountUp from 'vue-countup-v3'

const props = defineProps<{
  fieldName: string
  firstValue: number
  secondValue: number
}>()

const BASE_YEAR = 1950

function normalizeValue(value: number) {
  return props.fieldName === 'year' ? value - BASE_YEAR : value
}

// Fields where a smaller number is the better result. Everything not listed
// here as lower/higher (e.g. year, engine_size) has no meaningful "winner",
// so no side is highlighted.
const LOWER_IS_BETTER = new Set(['price', 'weight', 'consumption', 'acceleration'])
const HIGHER_IS_BETTER = new Set(['horsePower', 'torque', 'speedMax'])

// Which side wins this stat, or null when it's a tie / a neutral field.
const winner = computed<'first' | 'second' | null>(() => {
  const a = props.firstValue
  const b = props.secondValue
  // 0 means the figure is missing for that bike: nothing to compare.
  if (a === b || !a || !b) return null
  if (LOWER_IS_BETTER.has(props.fieldName)) return a < b ? 'first' : 'second'
  if (HIGHER_IS_BETTER.has(props.fieldName)) return a > b ? 'first' : 'second'
  return null
})

const max = computed(() =>
  Math.max(normalizeValue(props.firstValue), normalizeValue(props.secondValue))
)
const firstPercent = computed(() =>
  max.value ? (normalizeValue(props.firstValue) / max.value) * 100 : 0
)
const secondPercent = computed(() =>
  max.value ? (normalizeValue(props.secondValue) / max.value) * 100 : 0
)

function countUpOptions(number: number) {
  const { unit } = parseField(number)
  return {
    suffix: unit,
    useGrouping: props.fieldName !== 'year',
    separator: '\u00A0'
  }
}

function parseField(number: number): { value: number; unit: string } {
  switch (props.fieldName) {
    case 'price':
      return {
        value: number,
        unit: '€'
      }
    case 'consumption':
      return {
        value: number,
        unit: ' L/100km'
      }
    case 'acceleration':
      return {
        value: number,
        unit: ' s'
      }
    case 'speedMax':
      return {
        value: number,
        unit: ' km/h'
      }
    case 'torque':
      return {
        value: number,
        unit: ' Nm'
      }
    case 'weight':
      return {
        value: number,
        unit: ' kg'
      }
    case 'engine_size':
      return {
        value: number,
        unit: ' cc'
      }
    case 'horsePower':
      return {
        value: number,
        unit: ' ch'
      }
    case 'year':
      return {
        value: number,
        unit: ''
      }
    default:
      return {
        value: number,
        unit: ''
      }
  }
}

function tradFieldName(fieldName: string) {
  switch (fieldName) {
    case 'price':
      return 'Prix'
    case 'consumption':
      return 'Consommation'
    case 'acceleration':
      return '0-100 km/h'
    case 'speedMax':
      return 'Vitesse max'
    case 'torque':
      return 'Couple'
    case 'weight':
      return 'Poids'
    case 'engine_size':
      return 'Cylindrée'
    case 'horsePower':
      return 'Puissance'
    case 'year':
      return 'Année'
    default:
      return fieldName
  }
}
</script>

<template>
  <div class="mx-auto grid w-[80%] grid-cols-[1fr_auto_1fr] items-center gap-4 max-lg:w-[92%]! max-lg:gap-2">
    <div class="flex items-center justify-end gap-3 max-lg:gap-2">
      <!-- Fixed-width value column so every row's bar starts at the same x. -->
      <span
        class="w-28 shrink-0 text-right font-['krona-one'] text-base whitespace-nowrap tabular-nums max-lg:w-auto max-lg:text-xs"
        :class="winner === 'first' && 'text-(--ui-primary)'"
      >
        <count-up
          :end-val="parseField(props.firstValue).value"
          :options="countUpOptions(props.firstValue)"
        />
      </span>
      <div class="flex h-2 w-full max-w-64 justify-end bg-(--color-track-bg)">
        <span
          class="bar-value h-full"
          :class="winner === 'first' ? 'bg-(--ui-primary)' : 'bg-(--label-text)'"
          :style="{ width: firstPercent + '%' }"
        ></span>
      </div>
    </div>
    <p class="w-36 text-center text-sm! text-(--label-text) max-lg:w-24 max-lg:text-xs!">
      {{ tradFieldName(props.fieldName) }}
    </p>
    <div class="flex items-center gap-3 max-lg:gap-2">
      <div class="flex h-2 w-full max-w-64 bg-(--color-track-bg)">
        <span
          class="bar-value h-full"
          :class="winner === 'second' ? 'bg-(--ui-primary)' : 'bg-(--label-text)'"
          :style="{ width: secondPercent + '%' }"
        ></span>
      </div>
      <span
        class="w-28 shrink-0 text-left font-['krona-one'] text-base whitespace-nowrap tabular-nums max-lg:w-auto max-lg:text-xs"
        :class="winner === 'second' && 'text-(--ui-primary)'"
      >
        <count-up
          :end-val="parseField(props.secondValue).value"
          :options="countUpOptions(props.secondValue)"
        />
      </span>
    </div>
  </div>
</template>

<style scoped>
.bar-value {
  animation: slide-in 1.2s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes slide-in {
  from {
    width: 0;
  }
}
</style>
