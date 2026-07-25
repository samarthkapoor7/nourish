import { Card, CardContent } from '@/components/ui/card';
import { MOCK_HISTORY } from '@/constants/mock-data';
import { formatCalories, formatCurrency, formatGrams } from '@/utils/format';
import { Stagger, StaggerItem } from '@/components/motion/fade-up';

const INSIGHTS = [
  {
    id: 'budget',
    text: 'You stayed under budget for 6 consecutive days. Nourish will prioritize high-protein options under ₹300 for weekday lunches.',
  },
  {
    id: 'protein',
    text: 'Your protein intake increased 18% this week. The AI adjusted portion sizes to match this trend.',
  },
  {
    id: 'timing',
    text: 'Most orders placed between 12:30-1pm. Nourish now reserves your preferred restaurants ahead of lunch rush.',
  },
];

function getDayIndicator(calories: number, protein: number) {
  const isGoodCalories = calories >= 1800 && calories <= 2300;
  const isGoodProtein = protein >= 120;
  return isGoodCalories && isGoodProtein ? 'success' : 'amber';
}

export default function HistoryPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">History</h2>
        <p className="text-muted-foreground text-sm">Your recent nutrition and spend snapshots.</p>
      </div>

      <Card className="card-elevated">
        <CardContent className="p-0 sm:p-1">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-b border-white/6 text-left text-xs">
                  <th className="px-5 py-3 font-medium">Day</th>
                  <th className="px-5 py-3 font-medium">Calories</th>
                  <th className="px-5 py-3 font-medium">Protein</th>
                  <th className="px-5 py-3 font-medium">Spent</th>
                  <th className="px-5 py-3 font-medium">Meals</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_HISTORY.map((day) => {
                  const indicator = getDayIndicator(day.calories, day.proteinGrams);
                  return (
                    <tr key={day.day} className="border-b border-white/6 last:border-0 group">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-1 h-8 rounded-full ${indicator === 'success' ? 'bg-success' : 'bg-amber'}`} />
                          <div>
                            <span className="font-medium">{day.day}</span>
                            <span className="text-muted-foreground"> · {day.date}</span>
                          </div>
                        </div>
                      </td>
                      <td className="text-muted-foreground px-5 py-3">
                        {formatCalories(day.calories)}
                      </td>
                      <td className="text-muted-foreground px-5 py-3">
                        {formatGrams(day.proteinGrams)}
                      </td>
                      <td className="text-muted-foreground px-5 py-3">{formatCurrency(day.spent)}</td>
                      <td className="text-muted-foreground px-5 py-3">{day.mealsPlanned}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div>
        <h3 className="text-sm font-semibold mb-4">AI learned</h3>
        <Stagger className="grid gap-4 md:grid-cols-3" stagger={0.1}>
          {INSIGHTS.map((insight) => (
            <StaggerItem key={insight.id}>
              <Card className="card-elevated h-full">
                <CardContent className="p-4">
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {insight.text}
                  </p>
                </CardContent>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </div>
  );
}
