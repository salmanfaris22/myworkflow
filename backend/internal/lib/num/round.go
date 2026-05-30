package num

// Round2 rounds a float to two decimal places.
func Round2(f float64) float64 {
	return float64(int(f*100+0.5)) / 100
}
