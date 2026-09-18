import { useSwipeable } from "react-swipeable";
import { useNavigate } from "react-router-dom";

export default function SwipeBack({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  const handlers = useSwipeable({
    onSwipedRight: (eventData) => {
      if (eventData.initial[0] < 25 && eventData.deltaX > 80) {
        navigate(-1);
      }
    },
    trackMouse: false,
    preventScrollOnSwipe: false,
  });

  return (
    <div {...handlers} className="min-h-screen">
      {children}
    </div>
  );
}