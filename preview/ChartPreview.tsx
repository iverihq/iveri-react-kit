import { BarChart } from '../src/chart/index.js';
import { Badge, Button } from '../src/index.js';

const MONTH = Array.from({ length: 30 }, (_, index) => ({
    label: `${index + 1}`,
    title: `${index + 1} დეკემბერი`,
    value: (index * 7) % 24,
}));

/** `?chart`: a month and a nearly empty week of the bar chart, and a button whose label takes two lines on a phone. */
export function ChartPreview(): React.JSX.Element {
    return (
        <main className="mx-auto flex max-w-3xl flex-col gap-8 p-4">
            <h1 className="text-h1 font-bold">Charts</h1>
            <BarChart caption="Customers by day" data={MONTH} />
            <BarChart
                caption="Customers this week"
                data={['ორშ', 'სამ', 'ოთხ'].map((label, index) => ({ label, value: index === 1 ? 1 : 0 }))}
            />
            <Button isBlock>დადასტურების ბმულის ხელახლა გაგზავნა ელფოსტის მისამართზე</Button>
            <Button>Send</Button>
            <Badge tone="caution">Ends in 12 days</Badge>
        </main>
    );
}
