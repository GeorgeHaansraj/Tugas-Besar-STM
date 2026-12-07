import time
import cv2
import gradio as gr

def proses_frame(frame):
	if frame is None:
		return None
	# perkiraan latensi (kirim frame -> proses server -> terima frame)
	time.sleep(0.18) #time.sleep(0) juga tetap tidak realtime

	# efek grayscale + kotak
	gray = cv2.cvtColor(frame, cv2.COLOR_RGB2GRAY)
	return gray

demo = gr.Interface(
	fn = proses_frame,
	inputs = gr.Image(sources=["webcam"], streaming=True),
	outputs = gr.Image(),
	live = True
)

demo.launch()
